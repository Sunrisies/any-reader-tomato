/**
 * 番茄下载器 API 注册
 *
 * webview 侧调用 `post@tomato/xxx`, 这里转成对 book.exe 的 HTTP 请求.
 * 下载任务结束后由宿主负责把生成的书自动打开到阅读器.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { requestJson, TomatoConn, TomatoError } from './client';
import { tomatoServer } from './server';
import { getLocalBookDir, listLocalBooks } from './updates';

const JOB_POLL_MS = 2000;

function ok(data: any) {
  return { code: 0, data, msg: '' };
}

function fail(err: any) {
  return { code: -1, data: null, msg: err?.message || '番茄服务调用失败' };
}

/** 从 job 标题在下载目录里找出刚生成的书 */
function findGeneratedBook(saveDir: string, title: string, startedAt: number): string | undefined {
  if (!saveDir || !fs.existsSync(saveDir)) return undefined;

  const candidates: { file: string; mtime: number }[] = [];
  for (const name of fs.readdirSync(saveDir)) {
    const ext = path.extname(name).toLowerCase();
    if (ext !== '.epub' && ext !== '.txt') continue;
    const full = path.join(saveDir, name);
    try {
      const stat = fs.statSync(full);
      if (!stat.isFile()) continue;
      if (stat.mtimeMs < startedAt - 5000) continue;
      candidates.push({ file: full, mtime: stat.mtimeMs });
    } catch {
      continue;
    }
  }
  if (!candidates.length) return undefined;

  const base = (name: string) => path.basename(name, path.extname(name));
  const exact = candidates.find((c) => base(c.file) === title);
  if (exact) return exact.file;

  const partial = candidates.find((c) => title && base(c.file).includes(title));
  if (partial) return partial.file;

  candidates.sort((a, b) => b.mtime - a.mtime);
  return candidates[0].file;
}

async function openBook(file: string) {
  if (path.extname(file).toLowerCase() === '.epub') {
    await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(file));
    return;
  }
  await vscode.commands.executeCommand('any-reader.openFile', { fsPath: file });
}

const watched = new Map<number, { timer: NodeJS.Timeout; startedAt: number; title: string; bookId: string; conn: TomatoConn }>();

const lineCache = new Map<string, { size: number; lines: number }>();

/** 统计文件行数(按换行符), 文件未变化时复用缓存 */
function countLines(file: string): number {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return 0;
  }
  const cached = lineCache.get(file);
  if (cached && cached.size === stat.size) return cached.lines;

  const fd = fs.openSync(file, 'r');
  let lines = 0;
  try {
    const buf = new Uint8Array(64 * 1024);
    let read: number;
    let hasContent = false;
    let lastByte = 10;
    while ((read = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hasContent = true;
      for (let i = 0; i < read; i++) {
        if (buf[i] === 10) lines++;
      }
      lastByte = buf[read - 1];
    }
    // 最后一行没有换行符也算一行
    if (hasContent && lastByte !== 10) lines++;
  } finally {
    fs.closeSync(fd);
  }
  lineCache.set(file, { size: stat.size, lines });
  return lines;
}

/** 从落盘文件推算进度: status.json 的 chapter_count 为总数, downloaded_chapters.jsonl 行数为已完成章节数 */
function readDiskProgress(saveDir: string, bookId: string): { saved_chapters: number; chapter_total: number } | undefined {
  if (!saveDir || !bookId) return undefined;
  const dir = path.join(saveDir, String(bookId));
  const statusFile = path.join(dir, 'status.json');
  const jsonlFile = path.join(dir, 'downloaded_chapters.jsonl');
  if (!fs.existsSync(statusFile) && !fs.existsSync(jsonlFile)) return undefined;

  let chapterTotal = 0;
  try {
    const status = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
    chapterTotal = Number(status?.chapter_count) || 0;
  } catch {
    // status.json 可能正在写入, 下次轮询再试
  }
  const saved = countLines(jsonlFile);
  if (!chapterTotal && !saved) return undefined;
  return { saved_chapters: saved, chapter_total: chapterTotal };
}

/**
 * 给任务列表补充进度.
 * 正常情况用 book.exe 返回的 progress; 若它没给(字段缺失或为 null),
 * 则从 save_path/<book_id>/ 下的落盘文件兜底计算.
 */
async function enrichJobsProgress(conn: TomatoConn, items: any[]) {
  const needDisk: any[] = [];
  for (const job of items || []) {
    const state = String(job?.state ?? '').toLowerCase();
    const active = state === 'queued' || state === 'running';
    const progress = job?.progress;
    const hasProgress = progress && typeof progress.chapter_total === 'number' && progress.chapter_total > 0;
    if (!active) continue;
    if (!hasProgress) {
      needDisk.push(job);
    }
  }
  if (!needDisk.length) return items;

  let saveDir = '';
  try {
    const status = await requestJson<{ save_dir?: string }>(conn, '/api/status', { timeoutMs: 5000 });
    saveDir = status.save_dir || '';
  } catch {
    return items;
  }

  for (const job of needDisk) {
    const disk = readDiskProgress(saveDir, job.book_id);
    if (!disk) continue;
    job.progress = {
      ...(job.progress || {}),
      saved_chapters: disk.saved_chapters,
      chapter_total: disk.chapter_total || job.progress?.chapter_total || 0,
      source: 'disk'
    };
  }
  return items;
}

function watchJob(conn: TomatoConn, jobId: number, title: string, bookId = '') {
  if (watched.has(jobId)) return;

  const startedAt = Date.now();
  const timer = setInterval(async () => {
    let job: any;
    try {
      const res = await requestJson<{ items: any[] }>(conn, `/api/jobs?id=${jobId}`, { timeoutMs: 8000 });
      job = res.items?.[0];
    } catch {
      return;
    }
    if (!job) return;

    // 服务端 JobState 用 snake_case 序列化(queued/running/done/failed/canceled)
    const state = String(job.state ?? '').toLowerCase();

    if (state === 'done') {
      stopWatching(jobId);
      try {
        const status = await requestJson<{ save_dir: string }>(conn, '/api/status', { timeoutMs: 8000 });
        const file = findGeneratedBook(status.save_dir, job.title || title, startedAt);
        if (!file) {
          vscode.window.showWarningMessage(`《${job.title || title}》下载完成, 但没有在 ${status.save_dir} 找到文件`);
          return;
        }
        await openBook(file);
      } catch (err: any) {
        vscode.window.showErrorMessage(`打开《${job.title || title}》失败: ${err?.message || err}`);
      }
      return;
    }

    if (state === 'failed') {
      stopWatching(jobId);
      vscode.window.showErrorMessage(`《${job.title || title}》下载失败`);
      return;
    }
    if (state === 'canceled') {
      stopWatching(jobId);
    }
  }, JOB_POLL_MS);

  watched.set(jobId, { timer, startedAt, title, bookId, conn });
}

function stopWatching(jobId: number) {
  const entry = watched.get(jobId);
  if (!entry) return;
  clearInterval(entry.timer);
  watched.delete(jobId);
}

export function disposeTomatoApi() {
  for (const jobId of [...watched.keys()]) stopWatching(jobId);
}

export function registerTomatoApi(pm: any) {
  pm.answer('post@tomato/status', async () => {
    try {
      const conn = await tomatoServer.ensure();
      const status = await requestJson(conn, '/api/status', { timeoutMs: 8000 });
      return ok({ ...status, port: conn.port });
    } catch (err) {
      return fail(err);
    }
  });

  pm.answer('post@tomato/search', async ({ q }: any) => {
    const keyword = String(q || '').trim();
    if (!keyword) return ok({ items: [] });
    try {
      const conn = await tomatoServer.ensure();
      return ok(await requestJson(conn, `/api/search?q=${encodeURIComponent(keyword)}`, { timeoutMs: 30000 }));
    } catch (err) {
      return fail(err);
    }
  });

  pm.answer('post@tomato/preview', async ({ bookId }: any) => {
    if (!bookId) return fail(new Error('缺少 bookId'));
    try {
      const conn = await tomatoServer.ensure();
      return ok(await requestJson(conn, `/api/preview/${encodeURIComponent(String(bookId))}`, { timeoutMs: 60000 }));
    } catch (err) {
      return fail(err);
    }
  });

  pm.answer('post@tomato/download', async ({ bookId, title }: any) => {
    if (!bookId) return fail(new Error('缺少 bookId'));
    try {
      const conn = await tomatoServer.ensure();
      const job: any = await requestJson(conn, '/api/jobs', {
        method: 'POST',
        body: { book_id: String(bookId) },
        timeoutMs: 15000
      });
      if (job?.id) watchJob(conn, job.id, title || '', String(bookId || ''));
      return ok(job);
    } catch (err) {
      if (err instanceof TomatoError && err.status === 429) {
        return fail(new Error('番茄下载器同时只允许一个任务, 请等当前任务结束'));
      }
      return fail(err);
    }
  });

  pm.answer('post@tomato/jobs', async () => {
    try {
      const conn = await tomatoServer.ensure();
      const data: any = await requestJson(conn, '/api/jobs', { timeoutMs: 8000 });
      await enrichJobsProgress(conn, data?.items || []);
      return ok(data);
    } catch (err) {
      return fail(err);
    }
  });

  pm.answer('post@tomato/cancel', async ({ id }: any) => {
    if (!id) return fail(new Error('缺少任务 id'));
    try {
      const conn = await tomatoServer.ensure();
      const res = await requestJson(conn, `/api/jobs/${id}/cancel`, { method: 'POST', timeoutMs: 8000 });
      stopWatching(Number(id));
      return ok(res);
    } catch (err) {
      return fail(err);
    }
  });

  pm.answer('post@tomato/library', async () => {
    try {
      const conn = await tomatoServer.ensure();
      return ok(await requestJson(conn, '/api/library', { timeoutMs: 15000 }));
    } catch (err) {
      return fail(err);
    }
  });

  pm.answer('post@tomato/open', async ({ file }: any) => {
    if (!file) return fail(new Error('缺少文件路径'));
    try {
      await openBook(String(file));
      return ok(true);
    } catch (err) {
      return fail(err);
    }
  });

  // 删除下载任务记录(只删任务列表里的记录, 不删已下载文件)
  pm.answer('post@tomato/job-delete', async ({ id }: any) => {
    if (!id) return fail(new Error('缺少任务 id'));
    try {
      const conn = await tomatoServer.ensure();
      let title = '';
      let state = '';
      try {
        const res = await requestJson<{ items: any[] }>(conn, `/api/jobs?id=${id}`, { timeoutMs: 8000 });
        const job = res.items?.[0];
        title = job?.title || '';
        state = String(job?.state ?? '').toLowerCase();
      } catch {
        // 查不到就直接尝试删除
      }
      if (state === 'queued' || state === 'running') {
        return fail(new Error('任务正在进行中, 请先取消再删除'));
      }
      const name = title ? `《${title}》` : '';
      const choice = await vscode.window.showWarningMessage(`删除下载任务记录${name}?`, { modal: true, detail: '只删除任务列表中的记录, 不会删除已下载的文件.' }, '删除');
      if (choice !== '删除') return ok({ deleted: false });

      await requestJson(conn, `/api/jobs/${encodeURIComponent(String(id))}`, { method: 'DELETE', timeoutMs: 8000 });
      stopWatching(Number(id));
      return ok({ deleted: true });
    } catch (err) {
      return fail(err);
    }
  });

  // 本地书列表 + 章节数对比(本地已下载 vs 番茄最新)
  pm.answer('post@tomato/local-books', async ({ refresh }: any = {}) => {
    try {
      const doRefresh = !!refresh;
      let searchFn: ((query: string) => Promise<any[]>) | undefined;
      if (doRefresh) {
        try {
          const conn = await tomatoServer.ensure();
          searchFn = async (query: string) => {
            const res: any = await requestJson(conn, `/api/search?q=${encodeURIComponent(query)}`, { timeoutMs: 30000 });
            return res?.items || [];
          };
        } catch {
          // 服务没起来时只用本地数据, 不阻塞列表
        }
      }
      return ok({ books: await listLocalBooks(doRefresh, searchFn) });
    } catch (err) {
      return fail(err);
    }
  });

  // 删除已下载到本地的书(限制在本地书目录内, 仅允许 epub/txt); 可选同时清理 <book_id> 缓存目录
  pm.answer('post@bookshelf/delete', async ({ path: filePath }: any) => {
    if (!filePath) return fail(new Error('缺少文件路径'));
    try {
      const root = getLocalBookDir();
      const target = path.resolve(String(filePath));
      const rel = path.relative(root, target);
      if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
        return fail(new Error('只能删除本地书目录中的文件'));
      }
      if (!fs.existsSync(target)) return fail(new Error('文件不存在, 可能已被删除'));
      const stat = fs.statSync(target);
      if (!stat.isFile()) return fail(new Error('只能删除文件'));
      const ext = path.extname(target).toLowerCase();
      if (ext !== '.epub' && ext !== '.txt') return fail(new Error('只支持删除 epub/txt 文件'));

      const name = path.basename(target);
      const bookName = path.basename(target, path.extname(target));

      // 找到对应的下载缓存目录(优先用本地书列表里解析出的 book_id)
      let cacheDir = '';
      try {
        const rows = await listLocalBooks(false);
        const row = rows.find((item) => path.resolve(item.path) === target);
        if (row?.bookId) {
          const candidate = path.join(root, row.bookId);
          if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) cacheDir = candidate;
        }
        if (cacheDir && [...watched.values()].some((w) => w.bookId && w.bookId === row?.bookId)) {
          return fail(new Error('这本书正在更新中, 请先取消更新再删除'));
        }
      } catch {
        // 查找缓存目录失败不影响删除书籍本身
      }

      let choice: string | undefined;
      if (cacheDir) {
        choice = await vscode.window.showWarningMessage(
          `确定删除《${name}》吗?`,
          { modal: true, detail: '将从本地书目录移除该书文件，删除后不可恢复。\n同时可以清理这本书的下载缓存目录（章节缓存、封面、下载状态等），释放磁盘空间。' },
          '仅删除书籍',
          '删除并清理缓存'
        );
      } else {
        choice = await vscode.window.showWarningMessage(`确定删除《${name}》吗?`, { modal: true, detail: '将从本地书目录移除该文件, 删除后不可恢复.' }, '删除');
      }
      if (!choice) return ok({ deleted: false });

      const cleanCache = choice === '删除并清理缓存';
      if (choice !== '删除' && !cleanCache) return ok({ deleted: false });

      fs.unlinkSync(target);
      let cacheCleared = false;
      if (cleanCache && cacheDir) {
        try {
          fs.rmSync(cacheDir, { recursive: true, force: true });
          cacheCleared = true;
        } catch {
          // 缓存清理失败(例如文件被占用)不影响书籍已删除
        }
      }
      return ok({ deleted: true, cacheCleared, bookName });
    } catch (err) {
      return fail(err);
    }
  });
}
