# DSH 输入框截图控件

Windows 版 DeepSeek Harness 的输入框截图插件。点击输入框工具栏里的截图图标，框选后点“确定”，图片就会加入当前输入框，可继续打字后一起发送。

## 交互

- 点截图按钮后冻结整个桌面，拖动鼠标选择区域。
- **松开鼠标后**，选区旁才出现“取消／确定”；靠近屏幕底边时自动放到上方。
- 重新拖动选区时隐藏按钮，松开后重新定位。
- `Enter` 确定，`Esc` 取消。未框选时也可按 `Esc` 退出。
- 右键点击截图按钮，可以将剪贴板图片加入输入框。
- 支持多显示器、负坐标和屏幕缩放；截图工具不会保存图片文件或修改剪贴板。

截图使用本机 Python + Pillow + Tkinter，无需浏览器屏幕共享权限。确认后，图片通过 DSH 原有附件流程加入发起截图的会话；插件本身不自动发送消息。

## 环境

- Windows 版 DeepSeek Harness，当前适配版本：`0.2.2-rc.5`。
- DSH 自带 Python（包含 Pillow 和 Tkinter）优先，其次尝试本机 Miniconda / PATH 中的 Python。
- 如果使用自己的 Python，需要安装 Pillow，且该 Python 包含 Tkinter。

## 安装

将本仓库作为本地 DSH bundle 安装。可在 DSH 插件管理器中选择本地 bundle；手动安装时：

1. 将仓库克隆到一个长期保留的目录。
2. 在 DSH 使用的 profile 目录中，将 `@local/composer-screenshot` 依赖链接到仓库路径，并通过 profile 的包管理器安装依赖。常见 profile 路径为 `%USERPROFILE%\.dsh\profiles\desktop`。
3. 把 `@local/composer-screenshot` 加到该 profile 的 `package.json` → `dsh.profile.bundles` 数组中。
4. 从 DSH“应用”菜单选择“退出”，再重新打开。仅关闭窗口或刷新页面不会重新加载 Host 截图接口。

依赖配置示例（请替换路径，保留原有依赖和 bundle）：

```json
{
  "dependencies": {
    "@local/composer-screenshot": "link:C:/path/to/dsh-composer-screenshot"
  },
  "dsh": {
    "profile": {
      "bundles": ["@local/composer-screenshot"]
    }
  }
}
```

仓库中的 `cordis.patch.yml` 已包含插件条目，无需重复插入。

## 排查

- 按钮不出现：检查 profile 的依赖链接和 bundles，再完整退出重开 DSH。
- 提示截图接口尚未加载：前端已更新、Host 仍为旧版本，完整退出重开即可。
- 截图失败：检查 Python 是否支持 `import PIL, tkinter`。当前只支持 Windows 本地桌面，不支持远程服务器截图。
- 选区留置约 170 秒会自动取消并关闭遮罩，防止遗留全屏窗口。

## 开发和检查

```sh
npm run check
npm test
```

测试覆盖 Host 图片返回、取消、无效输出、超时、重复调用互斥，以及选区裁剪和工具栏在屏幕边缘的定位。Host 单元测试使用假的子进程边界，不会打开截图窗口。

- `client.js`：DSH 输入框按钮、调用截图接口、加入图片附件。
- `index.js`：仅允许当前 DSH owner 调用的本地截图接口，启动一次性原生选区工具。
- `native_capture.py`：Windows 桌面截图与选区 UI。

仓库不包含截图、聊天记录、个人配置或本地调试资料。
