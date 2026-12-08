# DSH 输入框截图控件 · Windows

[下载 v1.3.0](https://github.com/fwliu1243/dsh-composer-screenshot/releases/tag/v1.3.0) · [版本记录](CHANGELOG.md) · [MIT 许可证](LICENSE)

为 Windows 版 DeepSeek Harness 提供输入框截图按钮。框选屏幕，确认后图片直接加入发起截图的会话，继续输入文字即可一起发送。

这是独立的社区插件，未与 DeepSeek 关联。

## 功能

- 在输入框工具栏中点击截图图标，冻结桌面并拖动框选。
- 松开鼠标后，选区旁显示“取消／确定”；靠近屏幕底部时自动移到选区上方。
- 重新拖动时隐藏工具栏，松开后重新定位。
- `Enter` 确定，`Esc` 取消；未框选时也可按 `Esc` 退出。
- 右键点击截图按钮，可将已有剪贴板图片加入输入框。
- 支持多显示器、负坐标与屏幕缩放。
- 与 [Codex 截图按钮](https://github.com/fwliu1243/codex-screenshot-tools) 共用捕获互斥锁，避免多个选区窗口同时打开。
- 宿主退出、插件释放、请求取消或超时时回收截图进程。

截图使用本机 Python、Pillow 和 Tkinter，无需浏览器屏幕共享权限。截图工具不落盘保存图片，也不修改剪贴板；确认后的图片通过 DSH 原有附件流程加入当前会话，插件不自动发送消息。

## 运行环境

- Windows 本地桌面的 DeepSeek Harness，本版验证版本为 `0.2.2-rc.5`。
- 优先使用 DSH 自带 Python；其次尝试 Miniconda 和 PATH 中的 Python。
- 自行安装 Python 时，需要 Python 3.10 或更新版本、Pillow 与 Tkinter：

```powershell
python -m pip install Pillow
python -c "import PIL, tkinter; print('依赖就绪')"
```

## 安装

1. 从 [GitHub Releases](https://github.com/fwliu1243/dsh-composer-screenshot/releases/tag/v1.3.0) 下载 `dsh-composer-screenshot-1.3.0.zip`，解压到长期保留的目录；也可克隆仓库。
2. 在 DSH 插件管理器中选择解压后的本地 bundle 目录。手动配置时，将 `@local/composer-screenshot` 依赖链接到该目录，并通过 profile 使用的包管理器安装依赖。
3. 确认 `@local/composer-screenshot` 已加入该 profile 的 `package.json` → `dsh.profile.bundles` 数组。
4. 从 DSH“应用”菜单选择“退出”，然后重新打开。仅关闭窗口或刷新页面不会重新加载 Host 截图接口。

常见 profile 目录为 `%USERPROFILE%\.dsh\profiles\desktop`。手动配置示例，请替换路径并保留已有依赖与 bundle：

```json
{
  "dependencies": {
    "@local/composer-screenshot": "link:C:/path/to/dsh-composer-screenshot-1.3.0"
  },
  "dsh": {
    "profile": {
      "bundles": ["@local/composer-screenshot"]
    }
  }
}
```

仓库中的 `cordis.patch.yml` 已包含插件条目，无需重复插入。发行页同时提供 npm 格式的 `.tgz` 包；本项目通过 GitHub 发行，不要求从 npm 注册表安装。

## 常见问题

- **按钮未出现**：检查 profile 的依赖链接及 bundles，随后完整退出并重开 DSH。
- **提示截图接口尚未加载**：前端已更新而 Host 仍为旧版本，完整退出并重开 DSH。
- **截图失败**：确认所用 Python 可执行 `import PIL, tkinter`。本插件不支持远程服务器截图。
- **截图正在进行**：先完成或取消已有截图，包括 Codex 截图按钮发起的操作。
- **遮罩长时间未关闭**：选区停留约 170 秒会自动取消，Host 请求另有 180 秒超时限制。

## 开发

```powershell
npm run check
npm test
```

测试覆盖 Host 图片响应、取消、无效输出、超时、并发互斥、插件释放，以及 Windows 宿主终止后的子进程回收；另有选区裁剪和屏幕边缘工具栏定位检查。Host 单元测试使用模拟子进程，不会打开截图窗口。

| 文件 | 用途 |
| --- | --- |
| `client.js` | 输入框按钮、截图调用与图片附件插入 |
| `index.js` | 本地截图接口及请求生命周期 |
| `native_capture.py` | 屏幕捕获与选区界面 |
| `process_guard.py` | 宿主归属、进程回收及跨客户端互斥 |

发行包不包含截图、聊天记录、个人配置或本地调试资料。

## 许可证

[MIT](LICENSE) © 2026 fwliu1243。
