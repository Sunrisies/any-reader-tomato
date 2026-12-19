/**
 * 本地书章节数 & 远端最新章节数对比.
 *
 * 本地章节数来源(优先级从高到低):
 *   1. book.exe 的 <book_id>/status.json 里 downloaded 的键数
 *   2. epub 内 chapter_*.xhtml 章节文件数(旧版下载没有 status.json 时用这个)
 * 书的 book_id 来源:
 *   1. status.json
 *   2. book.exe 的 download_history.jsonl(按书名匹配)
 *   3. 用书名+作者在番茄搜索, 结果写入 ~/.any-reader/tomato-book-map.json 缓存
 * 远端章数来自番茄公开的目录接口(不需要签名), 结果带缓存避免频繁请求.
 */

import * as fs from 'node:fs';
import * as https from 'node:https';
import * as os from 'node:os';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { CONFIG_PATH } from '../constants';

export interface LocalBookRow {
  name: string;
  path: string;
  bookId: string;
  localChapters: number | null;
  remoteChapters: number | null;
  newChapters: number;
  checkedMs: number;
  /** status: 有下载状态记录; history: 来自下载历史; search: 搜索补全; '' 未知来源 */
  source: string;
}

interface CacheEntry {
  remoteTotal: number;
  checkedMs: number;
}

interface BookMapEntry {
  bookId: string;
  author?: string;
  source?: string;
  checkedMs?: number;
}

export type TomatoSearchFn = (query: string) => Promise<Array<{ book_id: string; title?: string; author?: string }>>;

const TTL_MS = 10 * 60 * 1000;

function readJson(file: string): any {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** 读取 any-reader 配置里的本地书目录, 读不到则用默认的 ~/.any-reader/local-book */
export function getLocalBookDir(): string {
  try {
    const cfg = readJson(CONFIG_PATH);
    if (cfg?.bookDir) return path.resolve(String(cfg.bookDir));
  } catch {
    // 配置不存在或为空时用默认值
  }
  return path.resolve(os.homedir(), '.any-reader', 'local-book');
}

const CACHE_FILE = path.join(os.homedir(), '.any-reader', 'tomato-updates-cache.json');
const BOOK_MAP_FILE = path.join(os.homedir(), '.any-reader', 'tomato-book-map.json');

let cache: Record<string, CacheEntry> | null = null;

function loadCache(): Record<string, CacheEntry> {
  if (cache) return cache;
  cache = {};

  // 先用 book.exe 自己维护的更新缓存打底(如果有), 让首次打开就能看到最新章数
  const exeCache = readJson(path.join(getLocalBookDir(), '.tnd_update_cache.json'))?.entries;
  if (exeCache && typeof exeCache === 'object') {
    for (const [id, value] of Object.entries<any>(exeCache)) {
      const remoteTotal = Number(value?.remote_total);
      if (Number.isFinite(remoteTotal) && remoteTotal > 0) {
        cache[id] = { remoteTotal, checkedMs: Number(value?.checked_ms) || 0 };
      }
    }
  }

  const own = readJson(CACHE_FILE);
  if (own && typeof own === 'object') {
    for (const [id, value] of Object.entries<any>(own)) {
      const remoteTotal = Number(value?.remoteTotal);
      const checkedMs = Number(value?.checkedMs) || 0;
      if (Number.isFinite(remoteTotal) && remoteTotal > 0 && checkedMs >= (cache[id]?.checkedMs || 0)) {
        cache[id] = { remoteTotal, checkedMs };
      }
    }
  }
  return cache;
}

function saveCache() {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache || {}, null, 2), 'utf8');
  } catch {
    // 缓存写失败不影响功能
  }
}

let bookMap: Record<string, BookMapEntry> | null = null;

function loadBookMap(): Record<string, BookMapEntry> {
  if (bookMap) return bookMap;
  const data = readJson(BOOK_MAP_FILE);
  const result: Record<string, BookMapEntry> = data && typeof data === 'object' ? data : {};
  bookMap = result;
  return result;
}

function saveBookMap() {
  try {
    fs.writeFileSync(BOOK_MAP_FILE, JSON.stringify(bookMap || {}, null, 2), 'utf8');
  } catch {
    // 忽略
  }
}

let historyIds: Map<string, string> | null = null;

/** 从 book.exe 的下载历史日志里读出 书名 -> book_id */
function loadHistoryBookIds(): Map<string, string> {
  if (historyIds) return historyIds;
  const map = new Map<string, string>();
  const file = path.join(os.homedir(), '.any-reader', 'tomato', 'logs', 'download_history.jsonl');
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const j = JSON.parse(line);
        if (j?.book_name && j?.book_id) map.set(String(j.book_name), String(j.book_id));
      } catch {
        // 跳过坏行
      }
    }
  } catch {
    // 没有历史日志
  }
  historyIds = map;
  return map;
}

/* ────────────────────────── EPUB 元数据(轻量 zip 解析) ────────────────────────── */

interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  localHeaderOffset: number;
}

interface EpubMeta {
  chapters: number | null;
  title?: string;
  author?: string;
}

function readZipEntries(fd: number, fileSize: number): ZipEntry[] {
  const tailSize = Math.min(fileSize, 65557);
  if (tailSize < 22) return [];
  const tail = Buffer.allocUnsafe(tailSize);
  fs.readSync(fd, tail as any, 0, tailSize, fileSize - tailSize);

  let eocd = -1;
  for (let i = tailSize - 22; i >= 0; i--) {
    if (tail.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return [];

  const totalEntries = tail.readUInt16LE(eocd + 10);
  const cdSize = tail.readUInt32LE(eocd + 12);
  const cdOffset = tail.readUInt32LE(eocd + 16);
  if (!cdSize || cdOffset + cdSize > fileSize) return [];

  const cd = Buffer.allocUnsafe(cdSize);
  fs.readSync(fd, cd as any, 0, cdSize, cdOffset);

  const entries: ZipEntry[] = [];
  let p = 0;
  for (let i = 0; i < totalEntries && p + 46 <= cd.length; i++) {
    if (cd.readUInt32LE(p) !== 0x02014b50) break;
    const method = cd.readUInt16LE(p + 10);
    const compressedSize = cd.readUInt32LE(p + 20);
    const nameLen = cd.readUInt16LE(p + 28);
    const extraLen = cd.readUInt16LE(p + 30);
    const commentLen = cd.readUInt16LE(p + 32);
    const localHeaderOffset = cd.readUInt32LE(p + 42);
    const name = cd.toString('utf8', p + 46, p + 46 + nameLen);
    entries.push({ name, method, compressedSize, localHeaderOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function readZipEntryData(fd: number, entry: ZipEntry): Buffer | null {
  const header = Buffer.allocUnsafe(30);
  fs.readSync(fd, header as any, 0, 30, entry.localHeaderOffset);
  if (header.readUInt32LE(0) !== 0x04034b50) return null;
  const nameLen = header.readUInt16LE(26);
  const extraLen = header.readUInt16LE(28);
  const dataStart = entry.localHeaderOffset + 30 + nameLen + extraLen;
  const compressed = Buffer.allocUnsafe(entry.compressedSize);
  fs.readSync(fd, compressed as any, 0, entry.compressedSize, dataStart);
  if (entry.method === 0) return compressed;
  if (entry.method === 8) {
    try {
      return zlib.inflateRawSync(compressed as any);
    } catch {
      return null;
    }
  }
  return null;
}

function decodeXml(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&amp;/g, '&')
    .trim();
}

const epubMetaCache = new Map<string, { size: number; mtimeMs: number; meta: EpubMeta }>();

/** 读取 epub 的章节文件数、书名、作者(按文件大小+修改时间缓存) */
function readEpubMeta(file: string): EpubMeta {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return { chapters: null };
  }
  const cached = epubMetaCache.get(file);
  if (cached && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) return cached.meta;

  const meta: EpubMeta = { chapters: null };
  let fd = -1;
  try {
    fd = fs.openSync(file, 'r');
    const entries = readZipEntries(fd, stat.size);
    const chapterFiles = new Set<string>();
    for (const entry of entries) {
      const base = entry.name.split('/').pop() || '';
      if (/^chapter_\d+\.[A-Za-z0-9]+$/i.test(base)) chapterFiles.add(base.toLowerCase());
    }
    if (chapterFiles.size > 0) meta.chapters = chapterFiles.size;

    const opf = entries.find((entry) => entry.name.toLowerCase().endsWith('.opf'));
    if (opf) {
      const data = readZipEntryData(fd, opf);
      if (data) {
        const text = data.toString('utf8');
        const title = /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i.exec(text);
        const creator = /<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i.exec(text);
        meta.title = decodeXml(title?.[1]);
        meta.author = decodeXml(creator?.[1]);
      }
    }
  } catch {
    // 解析失败就当作没有元数据
  } finally {
    if (fd >= 0) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
  epubMetaCache.set(file, { size: stat.size, mtimeMs: stat.mtimeMs, meta });
  return meta;
}

/* ────────────────────────── status.json 扫描 ────────────────────────── */

/** status.json 动辄几十 MB, 按 mtime+size 缓存解析结果, 只保留需要的字段 */
const statusMetaCache = new Map<string, { size: number; mtimeMs: number; meta: { bookId: string; name: string; localChapters: number } | null }>();

function readStatusMeta(root: string, dirName: string): { bookId: string; name: string; localChapters: number } | null {
  const file = path.join(root, dirName, 'status.json');
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return null;
  }
  const cached = statusMetaCache.get(file);
  if (cached && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) return cached.meta;

  let meta: { bookId: string; name: string; localChapters: number } | null = null;
  try {
    const status = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (status?.book_name && status?.book_id) {
      const downloaded = status.downloaded && typeof status.downloaded === 'object' ? Object.keys(status.downloaded).length : 0;
      meta = { bookId: String(status.book_id), name: String(status.book_name), localChapters: downloaded };
    }
  } catch {
    // status.json 可能正在写入, 下次轮询再读
  }
  statusMetaCache.set(file, { size: stat.size, mtimeMs: stat.mtimeMs, meta });
  return meta;
}

/** 从 <book_id>/status.json 收集 book_name -> 下载信息 */
function scanStatusDirs(root: string): Map<string, { bookId: string; localChapters: number }> {
  const result = new Map<string, { bookId: string; localChapters: number }>();
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return result;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const meta = readStatusMeta(root, entry.name);
    if (!meta) continue;
    result.set(meta.name, { bookId: meta.bookId, localChapters: meta.localChapters });
  }
  return result;
}

/* ────────────────────────── 远端章数 ────────────────────────── */

function fetchRemoteTotal(bookId: string): Promise<number | null> {
  return new Promise((resolve) => {
    const url = `https://fanqienovel.com/api/reader/directory/detail?bookId=${encodeURIComponent(bookId)}`;
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
          Referer: `https://fanqienovel.com/page/${bookId}`,
          Accept: 'application/json, text/plain, */*'
        },
        timeout: 15000
      },
      (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            const data = JSON.parse(raw)?.data;
            let total = 0;
            if (Array.isArray(data?.allItemIds)) total = data.allItemIds.length;
            if (!total && Array.isArray(data?.chapterListWithVolume)) {
              total = data.chapterListWithVolume.reduce((sum: number, vol: any) => sum + (Array.isArray(vol) ? vol.length : 0), 0);
            }
            resolve(total > 0 ? total : null);
          } catch {
            resolve(null);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
  });
}

async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index++];
      await fn(current);
    }
  });
  await Promise.all(workers);
}

/* ────────────────────────── 组装列表 ────────────────────────── */

function buildRows(root: string, c: Record<string, CacheEntry>): LocalBookRow[] {
  const statusMap = scanStatusDirs(root);
  const hist = loadHistoryBookIds();
  const map = loadBookMap();
  const rows: LocalBookRow[] = [];

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return rows;
  }

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (ext !== '.epub' && ext !== '.txt') continue;

    const name = path.basename(entry.name, ext);
    const full = path.join(root, entry.name);
    const statusMeta = statusMap.get(name);
    const epubMeta = ext === '.epub' ? readEpubMeta(full) : null;

    let bookId = '';
    let localChapters: number | null = null;
    let source = '';

    if (statusMeta) {
      bookId = statusMeta.bookId;
      localChapters = statusMeta.localChapters;
      source = 'status';
    } else {
      if (epubMeta?.chapters) localChapters = epubMeta.chapters;
      const histId = hist.get(name);
      if (histId) {
        bookId = histId;
        source = 'history';
      } else if (map[name]?.bookId) {
        bookId = map[name].bookId;
        source = map[name].source || 'search';
      }
    }
    if (!localChapters && epubMeta?.chapters) localChapters = epubMeta.chapters;

    const cached = bookId ? c[bookId] : undefined;
    const remoteChapters = cached ? cached.remoteTotal : null;
    const newChapters = localChapters !== null && remoteChapters !== null ? Math.max(0, remoteChapters - localChapters) : 0;

    rows.push({
      name,
      path: full,
      bookId,
      localChapters,
      remoteChapters,
      newChapters,
      checkedMs: cached?.checkedMs || 0,
      source
    });
  }
  return rows;
}

/** 书名+作者在番茄搜索补全 book_id, 结果写入缓存文件 */
async function resolveMissingBookIds(rows: LocalBookRow[], searchFn: TomatoSearchFn | undefined) {
  if (!searchFn) return;
  const map = loadBookMap();
  let changed = false;
  const norm = (value: any) =>
    String(value || '')
      .replace(/\s+/g, '')
      .toLowerCase();

  for (const row of rows) {
    if (row.bookId) continue;
    if (!row.path.toLowerCase().endsWith('.epub')) continue;
    const cached = map[row.name];
    if (cached?.bookId) continue;
    if (cached?.checkedMs && Date.now() - cached.checkedMs < 24 * 3600 * 1000) continue;

    const meta = readEpubMeta(row.path);
    const author = (meta.author || '').trim();
    if (!author) continue;

    try {
      const results = await searchFn(row.name);
      const matched = (results || []).find((item) => norm(item.title) === norm(row.name) && norm(item.author) === norm(author));
      map[row.name] = {
        bookId: matched ? String(matched.book_id) : '',
        author,
        source: matched ? 'search' : '',
        checkedMs: Date.now()
      };
      if (matched) {
        row.bookId = String(matched.book_id);
        row.source = 'search';
        row.remoteChapters = null;
        row.newChapters = 0;
        row.checkedMs = 0;
      }
      changed = true;
    } catch {
      // 搜索失败下次再试
    }
  }
  if (changed) saveBookMap();
}

async function refreshRemote(rows: LocalBookRow[], c: Record<string, CacheEntry>) {
  const ids = [...new Set(rows.map((row) => row.bookId).filter(Boolean))];
  await mapLimit(ids, 4, async (id) => {
    const total = await fetchRemoteTotal(id);
    if (total !== null) c[id] = { remoteTotal: total, checkedMs: Date.now() };
  });
  saveCache();
  for (const row of rows) {
    const cached = row.bookId ? c[row.bookId] : undefined;
    row.remoteChapters = cached ? cached.remoteTotal : null;
    row.checkedMs = cached?.checkedMs || 0;
    row.newChapters = row.localChapters !== null && row.remoteChapters !== null ? Math.max(0, row.remoteChapters - row.localChapters) : 0;
  }
}

/** 是否需要自动刷新(有带 book_id 的书但从没查过, 或缓存超过 TTL) */
export function needsRefresh(rows: LocalBookRow[]): boolean {
  return rows.some((row) => row.bookId && (!row.remoteChapters || !row.checkedMs || Date.now() - row.checkedMs > TTL_MS));
}

/**
 * 列出本地书及章节对比.
 * @param refresh true 时补全缺失的 book_id 并重新请求远端章数
 * @param searchFn 通过 book.exe 的番茄搜索接口补全 book_id
 */
export async function listLocalBooks(refresh = false, searchFn?: TomatoSearchFn): Promise<LocalBookRow[]> {
  const root = getLocalBookDir();
  const c = loadCache();

  let rows = buildRows(root, c);
  if (refresh) {
    await resolveMissingBookIds(rows, searchFn);
    await refreshRemote(rows, c);
    rows = buildRows(root, c);
  }
  return rows;
}
