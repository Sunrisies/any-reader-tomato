# Any Reader 番茄版

<p align="center">
  <img src="packages/vscode/resources/icon.png" width="140" alt="Any Reader 番茄版" />
</p>

<p align="center">
  <strong>在 VSCode 里搜番茄、下番茄、读番茄 —— 开箱即用</strong>
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=any-reader-tomato.any-reader-tomato">
    <img src="https://img.shields.io/visual-studio-marketplace/v/any-reader-tomato.any-reader-tomato?label=marketplace" alt="Marketplace version" />
  </a>
  <a href="https://marketplace.visualstudio.com/items?itemName=any-reader-tomato.any-reader-tomato">
    <img src="https://img.shields.io/visual-studio-marketplace/i/any-reader-tomato.any-reader-tomato" alt="Marketplace installs" />
  </a>
  <a href="https://github.com/Sunrisies/any-reader-tomato/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/license-GPL--3.0-blue" alt="License GPL-3.0" />
  </a>
  <a href="USAGE.md">
    <img src="https://img.shields.io/badge/docs-使用文档-2ea44f" alt="使用文档" />
  </a>
</p>

---

**Any Reader 番茄版** 是基于 [any-reader](https://github.com/aooiuu/any-reader) 的 VSCode 扩展分支。它在原版本地 TXT / EPUB 阅读能力之上，内置了番茄小说下载器，把 **搜索 → 下载 → 阅读 → 章节更新** 整条流程搬进了 VSCode 侧栏，不需要单独安装软件，也不需要配置书源规则。

> 📖 完整图文步骤、配置项和常见问题请见 **[使用文档 USAGE.md](USAGE.md)**。

## 功能亮点

| 模块 | 能力 |
| --- | --- |
| 🔍 番茄搜索 | 按书名/作者搜索，结果直接显示分类、章节数、字数、在读人数、评分、最新章节和简介；点开可看完整详情 |
| 📥 一键下载 | 内置番茄下载器 `book.exe`，自动拉起托管；任务进度实时显示，可取消、可删除记录；下载完成自动用内置阅读器打开 |
| 📚 本地书库 | 内置搜索框即时过滤；每本书显示 `已下载 X 章 / 最新 Y 章` 与 `可更新 +N 章` |
| 🔄 章节更新 | 一键增量更新新增章节，行内显示更新进度；旧书自动补全 `book_id` 与已下载章数 |
| 🗑️ 删除清理 | 删除书籍时可选同时清理 `<book_id>/` 下载缓存目录，释放磁盘空间 |
| 📖 阅读体验 | 本地 TXT / EPUB 阅读、EPUB 自定义编辑器、目录搜索、收藏、阅读历史、阅读样式与快捷键设置 |
| ✨ 界面改版 | VSCode 侧栏全部页面统一为精致原生风，自动适配深浅主题；底部工具栏带当前页高亮 |

### 界面预览

以下是扩展页面的深色主题渲染效果（用实际构建产物 + 示例数据生成，不包含个人路径）：

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/fanqie-search.png" width="340" alt="番茄小说搜索页" /><br />
      <sub>番茄搜索：结果卡片、评分/章数/在读徽标与下载任务</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/local-library.png" width="340" alt="本地书库" /><br />
      <sub>本地书库：搜索、已下载/最新章节数对比与可更新徽标</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/local-updating.png" width="340" alt="本地书库更新中" /><br />
      <sub>更新中：行内进度条、已下载章节数与取消按钮</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/settings.png" width="340" alt="设置页" /><br />
      <sub>设置：快捷键、阅读外观、本地目录与缓存</sub>
    </td>
  </tr>
</table>

### 和原版 any-reader 的关系

- 数据目录完全兼容（`~/.any-reader`），已有的本地书、收藏、阅读设置可以直接复用
- 原版依赖书源规则的「搜索 / 大搜索 / 大发现页 / 规则」入口已从侧栏移除（没有规则时无法使用）；命令面板的 `any-reader: 搜索`、`any-reader: 发现页` 会打开番茄页
- 扩展 ID 独立：`any-reader-tomato.any-reader-tomato`，可与原版 `aooiu.any-reader` 区分开

## 安装

**从 Marketplace 安装（推荐）**

在 VSCode 扩展面板搜索 **Any Reader 番茄版**，或打开：

👉 https://marketplace.visualstudio.com/items?itemName=any-reader-tomato.any-reader-tomato

**从 VSIX 安装**

```powershell
code --install-extension any-reader-tomato-1.12.0.vsix --force
```

安装/升级/卸载后请**完全重启 VSCode**。内置番茄下载器为 Windows 版，番茄下载相关功能目前仅支持 Windows 上的 VSCode；本地 TXT/EPUB 阅读不受平台限制。

## 快速开始

```text
1. 重启 VSCode → 点击活动栏 any-reader 图标打开侧栏
2. 点底部书本图标 → 番茄小说
3. 输入书名或作者 → 回车搜索 → 点击书名看详情 → 点「下载」
4. 下载中任务卡片显示进度（可取消）；完成后自动打开 EPUB 阅读
5. 点底部首页图标 → 本地：搜索本地书、查看章节数对比、点「更新」补新章
```

更详细的界面说明、更新机制、删除清理、数据备份和故障排查，请看 **[USAGE.md](USAGE.md)**。

## 数据与配置

所有数据保存在 `~/.any-reader`（Windows：`C:\Users\<用户名>\.any-reader`），与原版 any-reader 共用：

```text
~/.any-reader/
├─ local-book/                 # 本地书籍（EPUB/TXT）及 <book_id>/ 下载缓存
├─ config.vscode.json         # 阅读样式、快捷键、本地目录
├─ data.db                     # 原版规则/收藏/历史数据库
├─ tomato/                     # 内置下载器数据目录（config.yml、logs）
├─ tomato-book-map.json        # 旧书 book_id 补全缓存
├─ tomato-updates-cache.json   # 远端最新章数缓存
└─ tomato.json                 # 可选兜底配置
```

一般**无需修改任何设置**：内置 `book.exe` 自动使用，默认端口 `18423` 仅监听 `127.0.0.1`。如需自定义可修改 `any-reader.tomato.*` 配置项（见 [USAGE.md 第 10 节](USAGE.md#10-扩展配置项)）。

## 从源码构建

环境：Node.js 20+、pnpm、Git。

```bash
pnpm install --ignore-scripts        # isolated-vm 等非必要原生模块可跳过脚本
pnpm vscode:build                    # 构建 web 界面 + 扩展宿主

# 打包 VSIX（自动备份并还原被 publish.cjs 改写的 package.json）
node scripts/package-vscode.mjs any-reader-tomato-1.12.0.vsix

# 发布到 Marketplace（需先设置环境变量 VSCE_PAT）
node scripts/publish-vscode.mjs
```

主要新增代码：

```text
packages/vscode/src/tomato/        # 番茄下载器客户端、进程管理、API、章节更新检测
packages/vscode/resources/bin/     # 内置 book.exe
packages/web/src/pages/vscode/fanqie/   # 番茄搜索页
packages/web/src/pages/vscode/home/Local.vue  # 本地书库
packages/web/src/assets/vscode-ui.scss  # 统一设计样式层
scripts/package-vscode.mjs / publish-vscode.mjs
```

## 许可与声明

- 基于 [aooiuu/any-reader](https://github.com/aooiuu/any-reader)，遵循 **GPL3**
- 内置番茄下载器 `book.exe` 来自 [Tomato-Novel-Downloader](https://github.com/zhongbai2333/Tomato-Novel-Downloader)（**MIT**）
- 本扩展不提供任何内容或书源规则，所有内容均来自第三方站点；仅供个人学习、研究和技术交流使用，请于 24 小时内自行卸载，勿作商业用途
- 使用本扩展产生的任何后果由使用者自行承担，请遵守所在国家/地区的法律法规
- 原版完整用户协议及免责声明见 [aooiuu/any-reader](https://github.com/aooiuu/any-reader#readme)
