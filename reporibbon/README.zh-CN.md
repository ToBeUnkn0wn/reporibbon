# RepoRibbon

[打开在线编辑器](https://reporibbon.pages.dev/) · [English](README.md)

用公开的 GitHub 数据生成一张语言分布图。语言数量变化时，卡片尺寸保持不变，方便和其他统计卡片并排放进 README。这个仓库提供 MIT 许可的 SVG 渲染器、命令行工具和测试。在线编辑器使用同一套渲染器。

![波形卡片示例，数据为虚构示例](examples/wave.svg)

## 给 README 加一张自动更新的卡片

1. 在 **GitHub source** 输入用户名、组织名或 `owner/repo`，点 **Load**。也可以粘贴公开的 GitHub 仓库地址。
2. 选择版式、配色和主题。**More options** 可以设置边框、百分比，以及是否统计派生仓库和已归档仓库。
3. 点 **Create live link**，再点 **Copy Markdown**。将复制的内容粘贴到 README 并提交即可。
4. 如果想检查是否生效，点 **Check README**。工具会检查对应公开仓库默认分支上的 `README.md`，不会保存文件内容。

试用期间免费，无需登录、访问令牌或配置 GitHub Actions。创建动态链接会保存公开数据来源、样式和时间信息。缓存满 12 小时后，下次请求图片时会重新获取数据。GitHub 的图片缓存也可能延迟显示。若希望自行保存图片，直接点 **Download SVG** 下载静态文件即可。

## 选择版式

| 版式 | 固定尺寸 | 推荐用法 |
|---|---|---|
| [Wave](https://reporibbon.pages.dev/?layout=wave) | 720 × 222 | 个人主页的宽幅图 |
| [Strip](https://reporibbon.pages.dev/?layout=strip&mode=auto) | 720 × 88 | 一行图例的横条，适合放在项目介绍下 |
| [Compact](https://reporibbon.pages.dev/?layout=compact&mode=auto) | 495 × 195 | 和相同比例的统计卡片并排显示 |

![单行横条示例](examples/strip.svg)

个人和组织按最近推送的最多 100 个公开仓库统计，每个有主语言的仓库计一次，默认排除派生仓库和已归档仓库。单个项目则按 GitHub 返回的各语言字节数统计。颜色宽度代表占比，波形高度仅用于装饰。图例放不下的语言归入 Other。点击预览图下方的信息按钮可以查看完整数据。

## 在本地生成 SVG

安装 Node.js 24 或更新版本即可，无需安装第三方运行时依赖。

```sh
node reporibbon.mjs octocat --layout strip --mode auto --out languages.svg
node reporibbon.mjs microsoft/vscode --layout compact --palette tide --out project.svg
node reporibbon.mjs --help
npm test
```

把 `octocat` 换成自己的用户名。将生成的 SVG 提交到仓库，在 README 里写入 `![语言分布](./languages.svg)`。命令行工具会保留已有文件，请使用新的文件名。

本项目与 GitHub 官方无关。
