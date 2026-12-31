'use strict';
// Optional Windows setup. Nothing here runs on install, on start or when opening index.html.
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { createReadStream } = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');

const target = path.resolve(__dirname, '../server/runtime');
const archive = {
  name: 'llama-b13680-bin-win-cpu-x64.zip',
  url: 'https://github.com/ggml-org/llama.cpp/releases/download/b13680/',
  sha256: '72691caeafe65691ff33923e9326e6cc6f692cfd1109978a869b0ecd1f2c5fe6',
};
const model = {
  name: 'Qwen3-1.7B-Q4_K_M.gguf',
  url: 'https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/d7f544eead698dbd1f15126ef60b45a1e1933222/',
  sha256: 'b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897',
};
async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return false;
  }
}
async function verify(file, asset) {
  const hash = createHash('sha256');
  for await (const data of createReadStream(file)) hash.update(data);
  if (hash.digest('hex') !== asset.sha256) throw new Error('SHA-256 校验失败，未安装 ' + asset.name);
}
async function obtain(asset, folder, local) {
  const out = path.join(folder, asset.name);
  if (local) {
    console.log('从本地读取 ' + asset.name);
    await fs.copyFile(path.join(local, asset.name), out);
  } else {
    console.log('下载 ' + asset.name);
    execFileSync(
      'curl.exe',
      [
        '--fail',
        '--location',
        '--proto',
        '=https',
        '--proto-redir',
        '=https',
        '--connect-timeout',
        '30',
        '--retry',
        '3',
        '--progress-bar',
        '--output',
        out,
        asset.url + asset.name,
      ],
      { stdio: 'inherit', windowsHide: true },
    );
  }
  await verify(out, asset);
  return out;
}

async function setup() {
  if (process.platform !== 'win32' || process.arch !== 'x64')
    throw new Error('自动安装适用于 Windows x64。其他系统请按 README 手动配置。');
  const options = process.argv.slice(2);
  if (options.length && (options.length !== 2 || options[0] !== '--from')) {
    throw new Error('用法为 npm run setup:ai 或 npm run setup:ai -- --from "下载目录"');
  }
  if (await exists(target)) {
    if (
      (await exists(path.join(target, 'llama-server.exe'))) &&
      (await exists(path.join(target, model.name)))
    ) {
      await verify(path.join(target, model.name), model);
      console.log('已找到本地服务程序和匹配的模型，可运行 npm start。');
      return;
    }
    throw new Error(
      'server/runtime 已存在且文件不完整。请先检查该目录并将它移到别处，安装程序不会覆盖已有文件。',
    );
  }
  const tmp = await fs.mkdtemp(path.join(path.dirname(target), '.setup-'));
  const stage = path.join(tmp, 'runtime');
  try {
    await fs.mkdir(stage);
    const zip = await obtain(archive, tmp, options[1]);
    // Extract the CPU server, its shared libraries and the bundled OpenMP notice.
    execFileSync(
      'tar.exe',
      [
        '-xf',
        zip,
        '-C',
        stage,
        'llama-server.exe',
        'llama-server-impl.dll',
        'llama-common.dll',
        'llama.dll',
        'mtmd.dll',
        'ggml-base.dll',
        'ggml.dll',
        'ggml-cpu-*.dll',
        'libomp.dll',
        'LICENSE-LLVM-OpenMP',
      ],
      { stdio: 'inherit', windowsHide: true },
    );
    await obtain(model, stage, options[1]);
    await fs.rename(stage, target);
    console.log('本地 AI 已就绪。运行 npm start 即可开始。');
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
setup().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
