# Any Reader 番茄版

<p align="center">
  <img src="https://raw.githubusercontent.com/Sunrisies/any-reader-tomato/main/packages/vscode/resources/icon.png" width="128" alt="Any Reader 番茄版" />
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

基于 [any-reader](https://github.com/aooiuu/any-reader) 的 VSCode 插件分支（番茄增强版）。在本地 TXT / EPUB 阅读能力之上，**内置番茄小说搜索、下载、章节更新**，安装即用，不需要单独启动服务或配置书源规则。

> 📖 完整使用文档（界面说明、更新机制、数据备份、常见问题）：[USAGE.md](https://github.com/Sunrisies/any-reader-tomato/blob/main/USAGE.md)

<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/Sunrisies/any-reader-tomato/main/docs/screenshots/fanqie-search.png" width="300" alt="番茄小说搜索页" /><br />
      <sub>番茄搜索与下载任务</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://raw.githubusercontent.com/Sunrisies/any-reader-tomato/main/docs/screenshots/local-library.png" width="300" alt="本地书库" /><br />
      <sub>本地书库与章节数对比</sub>
    </td>
  </tr>
</table>

## 功能

- **番茄小说搜索**：侧栏内搜索番茄小说，结果显示书名、作者、分类、章节数、字数、在读人数、评分、最新章节和简介，点击可看完整详情
- **一键下载**：内置番茄下载器 `book.exe`，随扩展打包，自动拉起并托管，无需手动配置
- **实时下载进度**：番茄页和本地列表都显示 `更新中 120/560` 进度条，支持取消
- **本地书库**：
  - 搜索框按书名即时过滤
  - 章节数对比：`已下载 X 章 / 最新 Y 章`，有更新时显示 `可更新 +N 章` 与**更新**按钮
  - 一键更新新增章节，完成后自动打开 EPUB
  - 删除书籍可同时清理 `<book_id>/` 缓存目录（章节缓存、封面等）
  - 从阅读页返回本地列表时自动回到刚才打开的书并高亮
  - 记住上次停留的首页 Tab 与搜索关键词
- **旧书补全**：没有 `status.json` 的旧 EPUB 也能补全 `book_id` 与已下载章数
- **界面改版**：VSCode 侧栏页面统一精致原生风，自动适配深浅主题；旧 Webview UI Toolkit 组件替换为原生控件；底部工具栏带当前页高亮
- **保留原版能力**：TXT / EPUB 本地阅读、EPUB 编辑器直接打开、阅读样式设置、快捷键、收藏与阅读历史

## 安装与使用

在扩展面板搜索 **Any Reader 番茄版** 安装，或从 [Marketplace](https://marketplace.visualstudio.com/items?itemName=any-reader-tomato.any-reader-tomato) / [Releases](https://github.com/Sunrisies/any-reader-tomato/releases) 获取。

1. 安装后重启 VSCode，点击活动栏 **any-reader** 图标打开侧栏
2. 点底部工具栏的书本图标进入**番茄小说**，输入关键词回车搜索 → 点击书名看详情 → 点**下载**
3. 下载完成后自动用内置 EPUB 阅读器打开
4. **首页 → 本地**：搜索本地书、查看章节数对比、点**更新**补新章、删除（可选清理缓存）
5. 底部齿轮进入**设置**：快捷键、阅读外观、本地书籍目录、清除缓存

> 说明：旧版依赖书源规则的「搜索 / 大搜索 / 大发现页 / 规则」入口已从侧栏移除，命令面板的 `any-reader: 搜索`、`any-reader: 发现页` 会打开番茄页。

## 配置与数据

数据目录 `~/.any-reader` 与原版 any-reader 共用：`local-book/` 存本地书和下载缓存，`tomato/` 存内置下载器配置与日志，`config.vscode.json` 存阅读设置。

设置项：

| 设置项 | 默认值 | 说明 |
| --- | --- | --- |
| `any-reader.tomato.exePath` | 空 | 留空使用扩展内置 `book.exe` |
| `any-reader.tomato.dataDir` | 空 | 留空使用 `~/.any-reader/tomato` |
| `any-reader.tomato.port` | `18423` | 本地服务端口（仅监听 `127.0.0.1`） |
| `any-reader.tomato.password` | 空 | 下载器服务密码，未设置留空 |
| `any-reader.tomato.configRecovery` | `trust` | `config.yml` 处理方式 |
| `any-reader.tomato.autoStart` | `true` | 需要时自动启动内置下载器 |

要求：VSCode `>= 1.68.0`；内置番茄下载器目前为 Windows 版。

## 声明

- 本分支基于 [aooiuu/any-reader](https://github.com/aooiuu/any-reader)（GPL3）；内置 `book.exe` 来自 [Tomato-Novel-Downloader](https://github.com/zhongbai2333/Tomato-Novel-Downloader)（MIT）。
- 本扩展不提供任何内容或书源规则，所有内容来自第三方站点，仅供个人学习、研究和技术交流使用，请于 24 小时内自行卸载，勿作商业用途。
- 使用本扩展产生的任何后果由使用者自行承担，请遵守所在国家/地区的法律法规。
- 原版完整用户协议及免责声明见 [aooiuu/any-reader](https://github.com/aooiuu/any-reader#readme)。
