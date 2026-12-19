/**
 * 番茄下载器(book.exe) HTTP 客户端
 *
 * book.exe 以 `--server` 启动后提供本地 HTTP 接口, 这里只做最小封装.
 * 不依赖全局 fetch, 兼容扩展要求的最低 VSCode 版本(Node 16).
 */

import * as http from 'node:http';

export interface TomatoConn {
  host: string;
  port: number;
  password: string;
}

export interface TomatoRequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  timeoutMs?: number;
}

/** 番茄服务返回的业务错误, 带上 HTTP 状态码方便界面区分 */
export class TomatoError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'TomatoError';
    this.status = status;
  }
}

function describeStatus(status: number, payload: any): string {
  switch (status) {
    case 401:
      return '番茄服务密码错误, 请检查 any-reader.tomato.password';
    case 400:
      return '请求参数不合法';
    case 404:
      return '番茄服务找不到该资源';
    case 429:
      return '番茄下载器同时只允许一个下载任务, 请等当前任务结束';
    case 502:
      return '番茄上游接口请求失败, 稍后再试';
    case 503:
      return '番茄服务繁忙, 稍后再试';
    default:
      if (payload && typeof payload === 'object' && payload.error) return String(payload.error);
      return `番茄服务返回 HTTP ${status}`;
  }
}

export function requestJson<T = any>(conn: TomatoConn, path: string, options: TomatoRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, timeoutMs = 30000 } = options;

  return new Promise<T>((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (payload !== undefined) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = String(Buffer.byteLength(payload));
    }
    if (conn.password) headers['x-tomato-password'] = conn.password;

    const req = http.request(
      {
        host: conn.host,
        port: conn.port,
        path,
        method,
        headers
      },
      (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsed: any;
          try {
            parsed = raw ? JSON.parse(raw) : {};
          } catch {
            parsed = raw;
          }

          const status = res.statusCode ?? 0;
          if (status < 200 || status >= 300) {
            reject(new TomatoError(describeStatus(status, parsed), status));
            return;
          }
          resolve(parsed as T);
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('番茄服务请求超时'));
    });

    req.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'ECONNREFUSED') {
        reject(new TomatoError('番茄下载器服务未启动', 0));
        return;
      }
      reject(new TomatoError(err.message || '番茄服务连接失败', 0));
    });

    if (payload !== undefined) req.write(payload);
    req.end();
  });
}
