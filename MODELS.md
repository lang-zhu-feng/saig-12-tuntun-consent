# 豚豚授权中心 · 模型与外部服务

## 无需模型安装

当前版本只使用本机词表、明确的权限判断和固定答复模板。没有本地模型、在线推理服务、模型提供商、模型版本、权重仓库、下载链接或模型许可证。无需模型目录、密钥或推理配置。没有向 DeepSeek 或其他服务发送提问和档案的代码。

- ui.js 的 actions.parse 在页面内生成待核对草稿，保存时提交逐项选择。复杂否定可能误判，请分句设置，或清空短句手动选择。
- rules.js 的 Boundary.validate 在浏览器及服务端校验。logic.cjs 的 act、view 决定请求状态和可见字段。未识别的问题要求改述，不会交给在线模型。批准仅生成一次答复，不触发定位、支付或发送站外消息。

## 可复核的运行资源

| 资源 | 用途、版本与许可 |
| --- | --- |
| [Node.js](https://nodejs.org/) | 本机实测 24.22.3，安装 Node.js 24 到系统 PATH。运行时使用内置模块。[Node.js 许可](https://nodejs.org/dist/latest-v24.x/LICENSE) 包括 MIT 及随附组件声明。 |
| [SQLite](https://sqlite.org/) | 本机 Node 内置 3.54.1，由 node:sqlite 加载，无需另装。[公共领域声明](https://sqlite.org/copyright.html)。 |
| [Playwright](https://playwright.dev/) | 仅复测与录制，1.62.1，Apache-2.0。装入本题 node_modules，配合本机 [Microsoft Edge](https://www.microsoft.com/edge) 使用。Edge 按微软许可单独安装，不随工程分发。 |
| [FFmpeg](https://ffmpeg.org/) | 仅录制与解码，使用具备 libx264 的 9.0.2 可执行文件，以 FFMPEG 环境变量或 PATH 指定。不随工程分发。[许可随构建选项而异](https://ffmpeg.org/legal.html)。 |

执行 `node -p "process.versions"` 可查看 Node 和 SQLite 版本。缺少测试或录制工具时仍可直接运行本地服务。

## 地图和定位

随附 wuhan-osm.png 为 [2018 年武汉城区地图](https://commons.wikimedia.org/wiki/File:Map_of_Wuhan_Urban_Area（2018）.png)，© OpenStreetMap contributors，底图及页面裁取、叠加编号后的地图沿用 [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)。rules.js 的站点坐标据中文维基百科「汉口火车站 (地铁)」「司门口黄鹤楼站」「省博湖北日报站」。地图只用于约定公开站名，无法反映当前道路或提供导航。

不调用在线地图、瓦片或地理编码服务。点击估距才申请浏览器一次性定位，定位提供方式由浏览器和操作系统决定。map.js 只在页面计算直线距离，应用向本机服务提交选定站点编号。可跳过定位，拒绝、断网或缺图时从列表手选。网络断开时如本机服务不可达，保留页面，恢复后同步再提交。
