import * as vscode from 'vscode';
import { stringify } from 'qs';
import { COMMANDS } from './constants';
import { webviewProvider } from './sidebar/webviewProvider';
import { WebView } from './webview';
import { CustomEditorProvider } from './editorProvider/CustomEditorProvider';
import { tomatoServer } from './tomato/server';
import { disposeTomatoApi } from './tomato/api';

class App {
  private webView!: WebView;

  async activate(context: vscode.ExtensionContext) {
    this.webView = new WebView(context);
    tomatoServer.setExtensionPath(context.extensionPath);
    tomatoServer.logConfig('activate');

    // 注册命令
    const registerCommand = vscode.commands.registerCommand;
    [
      registerCommand(COMMANDS.searchBook, this.searchBook, this),
      registerCommand(COMMANDS.getChapter, this.getChapter, this),
      registerCommand(COMMANDS.discover, this.discover, this),
      registerCommand(COMMANDS.openUrl, this.openUrl, this),
      registerCommand(COMMANDS.openFile, this.openFile, this),
      registerCommand(COMMANDS.setTitle, this.setTitle, this),
      registerCommand(COMMANDS.tomato, () => this.webView.navigateTo('/fanqie'), this.webView),
      registerCommand(COMMANDS.home, () => this.webView.navigateTo('/home'), this.webView)
    ].forEach((command) => context.subscriptions.push(command));

    // 侧边栏 - webview
    webviewProvider.setExtensionPath(context.extensionPath);
    vscode.window.registerCustomEditorProvider('any-reader.customEditor.epub', new CustomEditorProvider(context));
    vscode.window.registerWebviewViewProvider('any-reader-webview', webviewProvider, {
      webviewOptions: {
        // 设置当 Webview 隐藏时保留上下文
        retainContextWhenHidden: true
      }
    });
  }

  deactivate() {
    disposeTomatoApi();
    tomatoServer.dispose();
  }

  // 搜索: 没有配置书源规则时, 原规则搜索用不了, 统一进入内置番茄搜索页
  async searchBook() {
    this.webView.navigateTo('/fanqie');
  }

  // 发现页: 同样依赖书源规则, 没有规则时进入内置番茄搜索页
  discover() {
    this.webView.navigateTo('/fanqie');
  }

  // 打开链接
  openUrl(url: string, title?: string) {
    this.webView.navigateTo(url, title);
  }

  // 设置标题
  setTitle(title: string) {
    this.webView.setTitle(title);
  }

  // 打开文件
  openFile(fileEvent: { fsPath: string }) {
    if (!fileEvent) return;
    this.webView.navigateTo(
      '/chapter?' +
        stringify({
          filePath: fileEvent.fsPath
        })
    );
  }

  /**
   * 获取章节
   */
  async getChapter(params: any) {
    const { ruleId, data } = params;

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Window,
        title: 'loading...',
        cancellable: false
      },
      async () => {
        webviewProvider.navigateTo(
          '/chapter?' +
            stringify({
              ruleId,
              ...data,
              filePath: data.url
            })
        );
      }
    );
  }
}

export const app = new App();
