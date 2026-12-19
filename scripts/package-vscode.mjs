#!/usr/bin/env node
/**
 * 构建并打包 VSCode 扩展 vsix。
 *
 * packages/vscode/scripts/publish.cjs 会就地改写 package.json（把 name 改成 any-reader、
 * 清空 devDependencies），这里先备份，打包结束后还原，避免污染工作区。
 *
 * 用法: node scripts/package-vscode.mjs [输出文件名]
 */

import { execFileSync } from 'node:child_process';
import { copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vscodeDir = join(root, 'packages', 'vscode');
const pkgPath = join(vscodeDir, 'package.json');
// 备份放到临时目录, 否则会被 vsce 一起打进 vsix
const backupPath = join(tmpdir(), `any-reader-package-${process.pid}.json.bak`);
const outFile = process.argv[2] || 'any-reader-custom.vsix';

function run(cmd, args, cwd) {
  execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
}

copyFileSync(pkgPath, backupPath);
try {
  run('pnpm', ['vscode:build'], root);
  run('npx', ['-y', '@vscode/vsce@3', 'package', '--no-dependencies', '-o', outFile], vscodeDir);
  console.log(`\n[完成] ${join(vscodeDir, outFile)}`);
} finally {
  copyFileSync(backupPath, pkgPath);
  rmSync(backupPath, { force: true });
  console.log('[还原] packages/vscode/package.json');
}
