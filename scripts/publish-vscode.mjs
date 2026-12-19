#!/usr/bin/env node
/**
 * 发布到 VS Code Marketplace。
 *
 * 前置条件:
 *   1. packages/vscode/package.json 里的 publisher 已改成你在 Marketplace 注册的 publisher ID
 *   2. 已设置环境变量 VSCE_PAT (Azure DevOps Personal Access Token, 需要 Marketplace > Manage 权限)
 *
 * 用法: node scripts/publish-vscode.mjs
 */

import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const vscodeDir = join(root, 'packages', 'vscode');
const pkgPath = join(vscodeDir, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));

if (!pkg.publisher || pkg.publisher === 'your-publisher-id') {
  console.error('[中止] 请先把 packages/vscode/package.json 的 publisher 改成你在 Marketplace 注册的 publisher ID');
  process.exit(1);
}
if (!process.env.VSCE_PAT) {
  console.error('[中止] 请先设置环境变量 VSCE_PAT（Azure DevOps Personal Access Token，需 Marketplace > Manage 权限）');
  process.exit(1);
}

const backupPath = join(tmpdir(), `any-reader-publish-${process.pid}.json.bak`);
copyFileSync(pkgPath, backupPath);

function run(cmd, args, cwd) {
  execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
}

try {
  run('pnpm', ['vscode:build'], root);
  run('npx', ['-y', '@vscode/vsce@3', 'publish', '--no-dependencies'], vscodeDir);
  console.log('\n[完成] 已发布到 VS Code Marketplace');
} finally {
  copyFileSync(backupPath, pkgPath);
  rmSync(backupPath, { force: true });
  console.log('[还原] packages/vscode/package.json');
}
