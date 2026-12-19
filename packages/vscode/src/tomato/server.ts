/**
 * 番茄下载器(book.exe) 服务进程管理
 *
 * book.exe 用 `--server` 参数启动本地 HTTP 服务, 插件在需要时自动拉起,
 * 扩展卸载/停用时只结束自己拉起的那个进程.
 */

import * as cp from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { requestJson, TomatoConn } from './client';

export const DEFAULT_PORT = 18423;

/** 内置 exe 的默认数据目录(存放 config.yml 与 logs) */
const DEFAULT_DATA_DIR = path.join(os.homedir(), '.any-reader', 'tomato');

interface TomatoSettings {
  exePath: string;
  dataDir: string;
  port: number;
  password: string;
  configRecovery: string;
  autoStart: boolean;
}

const CONFIG_KEYS = ['exePath', 'dataDir', 'port', 'password', 'configRecovery', 'autoStart'] as const;

/** 兜底配置: 当 VSCode 设置未生效时, 从 ~/.any-reader/tomato.json 读取 */
const FALLBACK_CONFIG = path.join(os.homedir(), '.any-reader', 'tomato.json');

function readFallbackConfig(): Partial<TomatoSettings> {
  try {
    return JSON.parse(fs.readFileSync(FALLBACK_CONFIG, 'utf8'));
  } catch {
    return {};
  }
}

/** 仅读取 VSCode 设置里显式配置过的项(空值不算) */
function readVSCodeSettings(): Partial<Record<keyof TomatoSettings, any>> {
  const cfg = vscode.workspace.getConfiguration();
  const out: Partial<Record<keyof TomatoSettings, any>> = {};
  for (const key of CONFIG_KEYS) {
    const value = cfg.get(`any-reader.tomato.${key}`);
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  }
  return out;
}

/** 打包进扩展的可执行文件路径 */
function bundledExePath(extensionPath: string): string {
  return extensionPath ? path.join(extensionPath, 'resources', 'bin', 'book.exe') : '';
}

function readSettings(extensionPath: string): TomatoSettings {
  const fromVSCode = readVSCodeSettings();
  const fallback = readFallbackConfig();
  const pick = <T>(key: keyof TomatoSettings, fallbackValue: T): T => {
    if (fromVSCode[key] !== undefined) return fromVSCode[key] as T;
    const fileValue = (fallback as any)[key];
    return fileValue === undefined || fileValue === null || fileValue === '' ? fallbackValue : (fileValue as T);
  };

  // 可执行文件: VSCode 设置 > 随扩展打包的内置副本 > tomato.json
  const bundled = bundledExePath(extensionPath);
  const hasBundled = !!bundled && fs.existsSync(bundled);
  let exePath = '';
  if (fromVSCode.exePath) exePath = String(fromVSCode.exePath).trim();
  else if (hasBundled) exePath = bundled;
  else exePath = String(fallback.exePath || '').trim();

  // 数据目录: VSCode 设置 > tomato.json > 内置模式下用 ~/.any-reader/tomato, 外部 exe 用其所在目录
  let dataDir = '';
  if (fromVSCode.dataDir) dataDir = String(fromVSCode.dataDir).trim();
  else if (fallback.dataDir) dataDir = String(fallback.dataDir).trim();
  else if (exePath === bundled) dataDir = DEFAULT_DATA_DIR;
  else dataDir = exePath ? path.dirname(exePath) : DEFAULT_DATA_DIR;

  return {
    exePath,
    dataDir,
    port: Number(pick('port', DEFAULT_PORT)) || DEFAULT_PORT,
    password: String(pick('password', '')).trim(),
    // book.exe 非交互启动时若 config.yml 权限校验不通过会直接退出, trust 表示本次沿用该配置
    configRecovery: String(pick('configRecovery', 'trust')),
    autoStart: pick<boolean>('autoStart', true) !== false
  };
}

/**
 * 保证数据目录存在. 没有 config.yml 时生成一份最小可用的配置,
 * 把下载产物落到 any-reader 的本地书目录, 这样读和下载共用同一个书库.
 */
function ensureDataDir(dataDir: string) {
  fs.mkdirSync(dataDir, { recursive: true });
  const configFile = path.join(dataDir, 'config.yml');
  if (fs.existsSync(configFile)) return;

  const localBook = path.join(os.homedir(), '.any-reader', 'local-book');
  fs.mkdirSync(localBook, { recursive: true });
  const content = [
    '# 由 any-reader 扩展自动生成',
    `save_path: "${localBook.replace(/\\/g, '/')}"`,
    'novel_format: epub',
    'use_official_api: true',
    'old_cli: false',
    ''
  ].join('\n');
  fs.writeFileSync(configFile, content, 'utf8');
}

/** 诊断日志落盘位置, 便于不依赖界面排查配置问题 */
const DEBUG_LOG = path.join(os.homedir(), '.any-reader', 'tomato-debug.log');

function appendDebugLog(lines: string[]) {
  try {
    fs.mkdirSync(path.dirname(DEBUG_LOG), { recursive: true });
    fs.appendFileSync(DEBUG_LOG, lines.join(os.EOL) + os.EOL, 'utf8');
  } catch {
    // 诊断失败不影响主流程
  }
}

/** 把配置的各个来源打到输出面板, 便于排查设置没生效的问题 */
function dumpConfig(output: vscode.OutputChannel) {
  const cfg = vscode.workspace.getConfiguration();
  const lines = [`[config] ${new Date().toISOString()} appName=${vscode.env.appName} remoteName=${vscode.env.remoteName ?? '-'}`];
  for (const key of CONFIG_KEYS) {
    const full = `any-reader.tomato.${key}`;
    const info = cfg.inspect<any>(full);
    lines.push(
      `[config] ${key}: value=${JSON.stringify(cfg.get(full))} default=${JSON.stringify(info?.defaultValue)} global=${JSON.stringify(
        info?.globalValue
      )} workspace=${JSON.stringify(info?.workspaceValue)} folder=${JSON.stringify(info?.workspaceFolderValue)}`
    );
  }
  output.appendLine(lines.join('\n'));
  appendDebugLog(lines);
}

export class TomatoServer {
  private child?: cp.ChildProcess;
  private conn?: TomatoConn;
  private starting?: Promise<TomatoConn>;
  private output?: vscode.OutputChannel;
  private extensionPath = '';

  setExtensionPath(extensionPath: string) {
    this.extensionPath = extensionPath;
  }

  private getOutput() {
    if (!this.output) this.output = vscode.window.createOutputChannel('any-reader 番茄');
    return this.output;
  }

  /** 扩展启动时记录一次配置诊断 */
  logConfig(tag: string) {
    const out = this.getOutput();
    out.appendLine(`[config] --- ${tag} ---`);
    appendDebugLog([`[config] --- ${tag} ---`]);
    const fallbackLine = `[config] fallback(tomato.json): ${JSON.stringify(readFallbackConfig())}`;
    out.appendLine(fallbackLine);
    appendDebugLog([fallbackLine]);
    const resolved = readSettings(this.extensionPath);
    const resolvedLine = `[config] resolved: exePath=${resolved.exePath} dataDir=${resolved.dataDir} port=${resolved.port}`;
    out.appendLine(resolvedLine);
    appendDebugLog([resolvedLine]);
    dumpConfig(out);
  }

  /** 拿到可用连接; 服务没起且允许自动启动时顺手拉起 */
  async ensure(): Promise<TomatoConn> {
    const settings = readSettings(this.extensionPath);
    const conn: TomatoConn = { host: '127.0.0.1', port: settings.port, password: settings.password };

    if (await this.probe(conn)) {
      this.conn = conn;
      return conn;
    }

    if (!settings.autoStart) {
      throw new Error('番茄下载器服务未启动, 且未开启自动启动(any-reader.tomato.autoStart)');
    }
    if (!settings.exePath) {
      throw new Error('未找到番茄下载器可执行文件, 请重新安装扩展或在设置里填写 any-reader.tomato.exePath');
    }
    if (!fs.existsSync(settings.exePath)) {
      throw new Error(`番茄下载器不存在: ${settings.exePath}`);
    }

    if (!this.starting) {
      this.starting = this.start(settings, conn).finally(() => {
        this.starting = undefined;
      });
    }
    return this.starting;
  }

  /** 探测服务是否已就绪 */
  async probe(conn: TomatoConn): Promise<boolean> {
    try {
      await requestJson(conn, '/api/status', { timeoutMs: 1500 });
      return true;
    } catch {
      return false;
    }
  }

  private async start(settings: TomatoSettings, conn: TomatoConn): Promise<TomatoConn> {
    const out = this.getOutput();
    ensureDataDir(settings.dataDir);
    const args = ['--server', '--data-dir', settings.dataDir];
    if (settings.password) args.push('--password', settings.password);
    if (settings.configRecovery) args.push('--config-recovery', settings.configRecovery);

    out.appendLine(`[启动] ${settings.exePath} ${args.join(' ')}`);
    out.appendLine(`[数据目录] ${settings.dataDir}`);

    const child = cp.spawn(settings.exePath, args, {
      cwd: settings.dataDir,
      windowsHide: true,
      env: {
        ...process.env,
        TOMATO_WEB_ADDR: `127.0.0.1:${settings.port}`
      }
    });

    child.stdout?.on('data', (d) => out.append(String(d)));
    child.stderr?.on('data', (d) => out.append(String(d)));
    child.on('exit', (code) => {
      out.appendLine(`[退出] 进程结束, code=${code}`);
      this.child = undefined;
    });
    child.on('error', (err) => {
      out.appendLine(`[错误] ${err.message}`);
    });

    this.child = child;

    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (await this.probe(conn)) {
        this.conn = conn;
        out.appendLine('[就绪] 番茄服务已启动');
        return conn;
      }
      if (child.exitCode !== null) {
        throw new Error('番茄下载器启动后立即退出, 详情见 "any-reader 番茄" 输出面板');
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new Error('番茄下载器启动超时(30s), 详情见 "any-reader 番茄" 输出面板');
  }

  /** 只结束由本扩展拉起的进程 */
  dispose() {
    if (this.child && this.child.exitCode === null) {
      this.child.kill();
      this.child = undefined;
    }
    this.conn = undefined;
    this.output?.dispose();
    this.output = undefined;
  }
}

export const tomatoServer = new TomatoServer();
