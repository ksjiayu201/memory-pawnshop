# 记忆当铺 · Memory Pawnshop

> 修表匠梁伯愿意拿和妻子相守五十年的记忆，换她多活一天。要是明早他认不出她了，这一天还值得换吗？

在五个雨夜里，你是当铺的掌柜。听客人讲完往事，摆弄柜台上的旧物，再给当票盖印。你的决定会从下一位客人的话里传回来。

[下载游戏和源码](https://github.com/ksjiayu201/memory-pawnshop/archive/refs/heads/main.zip) · [本地 AI](#local-ai) · [开发与测试](#development) · [MIT 许可](LICENSE)

![雨夜巷口的当铺，门口蹲着一只黑猫。主菜单可开始营业、查看记忆图鉴或阅读掌柜须知。](docs/rainy-night.png)

## 先玩一夜

1. 下载 ZIP，完整解压，在浏览器里打开根目录的 **`index.html`**。离线版无需安装依赖、注册账号或填写密钥。
2. 点「开始营业」和「聊一聊」，问问梁伯那只旧怀表。带星号的问题能提供可靠线索。
3. 点「查看旧怀表」，调节表盘，尝试「唤醒记忆」。如果拨错了，可以再试。
4. 打开当票，比较收当、退回和代付的代价。确认落印后，去看看第二夜谁会推门进来。

五名客人各带一件旧物，主线有五种结局。留意门口的黑猫。独立番外「雨夜来客」有三段离线故事，单独保存最近十二张散客当票。

| 操作 | 方法 |
| --- | --- |
| 选择、交谈、交易 | 鼠标或触屏 |
| 主菜单 | ↑ ↓ 选择，Enter 确认 |
| 调节机关 | ← → 微调 |
| 读完当前一句、关闭面板 | 空格、Esc |

存档保存在当前浏览器的本地存储中。换浏览器、换文件路径或访问不同端口时，存档可能不互通。重新开局会替换主线进度，已收集的记忆和结局会保留。设置里可以调节音量、文字速度和动态效果。

<a id="local-ai"></a>

## 可选的本地 AI

剧情版包含完整主线和全部结局。启用本地 AI 后，可以自由追问每位客人，或在「雨夜来客」中输入一件旧物，让客人讲一段与它有关的故事。模型可能记错细节，解谜以星标线索为准。

![第一夜，掌柜问梁伯和阿棠在哪里认识。对话框下方显示本机模型名称。](docs/conversation.png)

### Windows x64

安装 [Node.js](https://nodejs.org/) 22 或更新版本，在解压后的项目目录执行以下命令。首次安装需联网下载约 1.14 GB，建议至少留出 2 GB 空间。

```sh
npm run setup:ai
npm start
```

安装脚本使用系统的 `curl.exe` 和 `tar.exe`，验证下载文件的 SHA-256 后解压到 `server/runtime/`。模型和推理程序均未放入仓库。后续启动只需 `npm start`。如果浏览器没有自动打开，请访问终端显示的 `http://127.0.0.1` 地址。看到「雨夜来客」旁的 **AI** 标记即可提问。退出时在终端按 Ctrl+C。

- 模型为 [Qwen3-1.7B 的 Unsloth 量化版](https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/blob/d7f544eead698dbd1f15126ef60b45a1e1933222/Qwen3-1.7B-Q4_K_M.gguf)，文件名为 `Qwen3-1.7B-Q4_K_M.gguf`。
- 推理程序使用 [llama.cpp b13680](https://github.com/ggml-org/llama.cpp/releases/tag/b13680) 的 `llama-b13680-bin-win-cpu-x64.zip`。
- 已下载上述两个文件时，将它们放入同一个目录，执行 `npm run setup:ai -- --from "下载目录"` 即可离线安装。文件校验值见 [安装脚本](tools/setup-ai.cjs)。
- 手动配置时，将 `llama-server`（Windows 下为 `llama-server.exe`）、配套动态库和上述模型放入 `server/runtime/`，或通过环境变量 `PAWNSHOP_RUNTIME` 指定目录。其他系统需要自行准备兼容的本机程序，并手动打开终端显示的地址。自动安装只在 Windows x64 下提供。

网页服务和推理服务都只监听本机回环地址。对话由本机处理。缺少运行文件或模型未就绪时，可以继续使用剧情问答。

<a id="development"></a>

## 开发与测试

原生 HTML、CSS 和 JavaScript。网页可直接打开，开发工具与本地服务只使用 Node.js 内置模块，无需 `npm install`。

```sh
git clone https://github.com/ksjiayu201/memory-pawnshop.git
cd memory-pawnshop
npm test
npm run build
```

`npm test` 遍历 5,062 条可完成的剧情路线，检查灯火消耗、重复落印、结局条件和无模型时的本地服务。`npm run build` 会把剧情版、图片、声音、字体及许可打包成可独立打开的 `dist/memory-pawnshop.html`。

| 想改什么 | 从这里开始 |
| --- | --- |
| 客人的故事、灯火规则和结局 | [js/story.js](js/story.js) |
| 画面、对话框和存档 | [js/game.js](js/game.js)、[css](css/) |
| 旧物机关、图标和雨景 | [js/instruments.js](js/instruments.js)、[js/art.js](js/art.js) |
| 番外客人和本地对话 | [js/visitors.js](js/visitors.js)、[server](server/) |
| 回归测试 | [tests](tests/) |

## 署名与许可

项目由 [ksjiayu201](https://github.com/ksjiayu201) 发布，采用 [MIT License](LICENSE)。分发本项目或实质性部分时，请保留版权和许可声明。

游戏制作使用了 Codex、ImageGen 和 Sound。缝合像素字体及其上游字体保留原许可。模型、推理程序和其他组件的来源见 [素材与第三方许可](NOTICE.md)。
