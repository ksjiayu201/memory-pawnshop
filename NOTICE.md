# 素材与第三方许可

《记忆当铺》由 [ksjiayu201](https://github.com/ksjiayu201) 发布。人物与故事均为虚构。项目代码、剧情和项目自制素材按仓库 [MIT 许可](LICENSE) 提供，各第三方组件遵循各自的许可。

## 随游戏分发的内容

- `assets/art/` 中的十五张场景、人物、旧物和记忆插图由 OpenAI ImageGen 辅助生成。`docs/` 中的图片来自游戏实际运行画面。
- `assets/audio/` 中的配乐、雨声、门铃和落印声由 Sound 生成并经剪辑和音量调整。
- 界面图标和机关绘制见 `assets/lantern.svg`、`js/art.js` 及 `js/instruments.js`。代码和故事创作使用了 Codex 辅助。
- `assets/fonts/fusion.woff2` 使用 TakWolf 的 [缝合像素字体](https://github.com/TakWolf/fusion-pixel-font) 12px proportional 简体中文版本，字体文件保持原样。请保留 [Fusion Pixel Font](assets/fonts/OFL.txt)、[Ark Pixel](assets/fonts/ark-pixel-OFL.txt)、[Cubic 11](assets/fonts/cubic-11-OFL.txt) 和 [Galmuri](assets/fonts/galmuri-OFL.txt) 的许可文本。单文件构建将这些声明和项目许可一并嵌入。

## 用户按需安装的组件

下列程序和模型未随源码或单文件剧情版分发。若另行打包，请保留相应许可和上游声明。

| 组件 | 来源和许可 |
| --- | --- |
| Node.js | [项目](https://nodejs.org/) · [Node.js 及依赖许可](https://github.com/nodejs/node/blob/main/LICENSE) |
| llama.cpp | [Windows CPU x64 b13680](https://github.com/ggml-org/llama.cpp/releases/tag/b13680) · [MIT](https://github.com/ggml-org/llama.cpp/blob/b13680/LICENSE) · Windows 压缩包中的 `LICENSE-LLVM-OpenMP` |
| Qwen3-1.7B | [原始模型](https://huggingface.co/Qwen/Qwen3-1.7B) · [Unsloth GGUF](https://huggingface.co/unsloth/Qwen3-1.7B-GGUF) · [Apache 2.0](https://huggingface.co/Qwen/Qwen3-1.7B/blob/main/LICENSE) |
