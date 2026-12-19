# Any Reader 番茄版

<p align="center">
  <img src="packages/vscode/resources/icon.png" width="128" alt="Any Reader 番茄版" />
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=any-reader-tomato.any-reader-tomato">
    <img src="https://img.shields.io/visual-studio-marketplace/v/any-reader-tomato.any-reader-tomato" alt="Marketplace version" />
  </a>
  <a href="https://marketplace.visualstudio.com/items?itemName=any-reader-tomato.any-reader-tomato">
    <img src="https://img.shields.io/visual-studio-marketplace/i/any-reader-tomato.any-reader-tomato" alt="Marketplace installs" />
  </a>
  <a href="https://github.com/Sunrisies/any-reader-tomato/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/license-GPL3-blue" alt="License" />
  </a>
</p>

[any-reader](https://github.com/aooiuu/any-reader) 的 VSCode 插件分支（番茄增强版）。在原版本地 TXT / EPUB 阅读能力的基础上，**内置番茄小说搜索、下载、章节更新**，安装后开箱即用，不需要单独启动服务，也不需要配置书源规则。

> 本仓库基于 [aooiuu/any-reader](https://github.com/aooiuu/any-reader)（GPL3），与原版市场扩展 `aooiu.any-reader` 相互独立，数据目录兼容（`~/.any-reader`）。

## 新增功能

- **番茄小说搜索**：侧栏内直接搜索番茄小说，结果展示书名、作者、分类、章节数、字数、在读人数、评分、最新章节和简介；点击书名可展开完整详情
- **一键下载**：内置番茄下载器 `book.exe`，点击下载自动拉起并托管进程，无需手动开服务
- **下载进度**：番茄页与本地列表都显示实时进度（`更新中 120/560`），支持取消、失败提示
- **本地书库管理**：
  - 本地列表内置搜索框，按书名即时过滤
  - **章节数对比**：`已下载 X 章 / 最新 Y 章`，有更新时显示 `可更新 +N 章` 和**更新**按钮
  - 一键更新自动补下新增章节，完成后自动打开 EPUB
  - 删除书籍时可选择**同时清理缓存目录**（`downloaded_chapters.jsonl`、封面等，释放空间）
  - 阅读位置记忆：从阅读页返回本地列表时自动滚动到刚才打开的书并高亮
  - 记住上次停留的首页 Tab（本地 / 收藏 / 历史）和搜索关键词
- **旧书元数据补全**：没有 `status.json` 的旧 EPUB 也能补全 `book_id` 和已下载章数
  - 本地章数：读取 EPUB 内 `chapter_*.xhtml` 章节文件数
  - `book_id`：`status.json` → 下载历史日志 → 书名+作者搜索匹配（缓存到 `~/.any-reader/tomato-book-map.json`）
  - 最新章数：番茄公开目录接口，结果本地缓存 10 分钟
- **界面改版**：VSCode 侧栏全部页面统一为精致原生风，使用 VSCode 主题变量自动适配深浅主题；旧 `@vscode/webview-ui-toolkit` 组件替换为原生输入框、按钮、下拉框；底部工具栏带当前页高亮

## 安装

**方式一：从 Marketplace 安装（推荐）**

在 VSCode 扩展面板搜索 **Any Reader 番茄版**，或打开 [Marketplace 页面](https://marketplace.visualstudio.com/items?itemName=any-reader-tomato.any-reader-tomato) 点击 Install。

**方式二：本地 VSIX**

从 [Releases](https://github.com/Sunrisies/any-reader-tomato/releases) 或本仓库构建 `any-reader-tomato-<version>.vsix` 后：

```powershell
code --install-extension any-reader-tomato-1.12.0.vsix --force
```

要求：VSCode `>= 1.68.0`；内置番茄下载器目前为 Windows 版 `book.exe`（随扩展打包）。

## 使用说明

1. 安装后重启 VSCode，点击活动栏的 **any-reader** 图标打开侧栏
2. **番茄小说**：点击底部栏书本图标（或命令面板执行 `any-reader: 番茄小说`），输入关键词回车搜索 → 点击书名看详情 → 点 **下载**
3. 下载完成后会自动用内置 EPUB 阅读器打开；下载中的任务显示在番茄页顶部，可取消或删除记录
4. **首页 → 本地**：查看本地书库，支持搜索、章节数对比、更新、删除（可选清理缓存）、打开本地目录
5. **设置**：快捷键、阅读外观（字号/字重/行高/字距/段距/颜色/透明度）、本地书籍目录、清除缓存

> 说明：原版依赖书源规则的「搜索 / 大搜索 / 大发现页 / 规则」入口已从侧栏移除（没有规则时无法使用），命令面板里的 `any-reader: 搜索`、`any-reader: 发现页` 会打开番茄页。

## 数据与配置

所有数据位于 `~/.any-reader`，与原版 any-reader 共用：

| 路径 | 说明 |
| --- | --- |
| `local-book/` | 本地书籍（EPUB/TXT）及 `<book_id>/` 下载缓存 |
| `config.vscode.json` | 阅读样式、快捷键、本地书目录等配置 |
| `tomato/` | 番茄下载器数据目录（`config.yml`、`logs/`），默认 `save_path` 指向 `local-book` |
| `tomato-book-map.json` | 旧书 `book_id` 补全缓存 |
| `tomato-updates-cache.json` | 远端最新章数缓存 |

扩展设置项（一般无需修改，内置 `book.exe` 与默认端口即可使用）：

| 设置项 | 默认值 | 说明 |
| --- | --- | --- |
| `any-reader.tomato.exePath` | 空 | 留空使用扩展内置的 `resources/bin/book.exe`；填写则使用外部程序 |
| `any-reader.tomato.dataDir` | 空 | 留空使用 `~/.any-reader/tomato` |
| `any-reader.tomato.port` | `18423` | 内置下载器本地服务端口（仅监听 `127.0.0.1`） |
| `any-reader.tomato.password` | 空 | 下载器服务密码，未设置时留空 |
| `any-reader.tomato.configRecovery` | `trust` | 非交互启动时对 `config.yml` 的处理方式 |
| `any-reader.tomato.autoStart` | `true` | 需要时自动启动内置下载器 |

## 从源码构建

环境：Node.js 20+、pnpm、Git。

```bash
pnpm install --ignore-scripts   # isolated-vm 等非必要原生模块可跳过脚本
pnpm vscode:build               # 构建 web 界面 + 扩展宿主

# 打包 vsix（自动备份并还原被 publish.cjs 改写的 package.json）
node scripts/package-vscode.mjs any-reader-tomato-1.12.0.vsix

# 发布到 Marketplace（需先设置 VSCE_PAT）
node scripts/publish-vscode.mjs
```

## 目录结构（主要新增部分）

```
packages/vscode/
  resources/bin/book.exe      # 内置番茄下载器（来自 Tomato-Novel-Downloader v2.5.2, MIT）
  src/tomato/
    client.ts                 # book.exe HTTP 客户端
    server.ts                 # 子进程管理与配置解析
    api.ts                    # webview 接口：搜索/下载/任务/删除/本地书等
    updates.ts                # 本地章数/远端章数对比、旧书 book_id 补全
packages/web/src/
  pages/vscode/fanqie/        # 番茄搜索页
  pages/vscode/home/Local.vue # 本地书库
  assets/vscode-ui.scss       # 统一设计样式层
scripts/
  package-vscode.mjs          # 打包 vsix
  publish-vscode.mjs          # 发布 Marketplace
```

## 声明

- 本分支基于 [aooiuu/any-reader](https://github.com/aooiuu/any-reader)，遵循 GPL3 许可证；内置的番茄下载器 `book.exe` 来自 [Tomato-Novel-Downloader](https://github.com/zhongbai2333/Tomato-Novel-Downloader)（MIT）。
- 本软件不提供任何小说内容或书源规则，所有内容均来自第三方站点，仅供个人学习、研究和技术交流使用，请于 24 小时内自行卸载，勿作商业用途。
- 使用本软件产生的任何后果由使用者自行承担，请遵守所在国家/地区的法律法规。
- 原版完整用户协议及免责声明见 [aooiuu/any-reader](https://github.com/aooiuu/any-reader#readme)。
