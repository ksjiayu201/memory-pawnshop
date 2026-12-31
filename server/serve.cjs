/* 记忆当铺 · 仅本机运行。模型和浏览器之间只交换游戏正文。 */
'use strict';
const http = require('node:http'),
  net = require('node:net'),
  fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const base = path.resolve(__dirname, '..');
const runtime = path.resolve(process.env.PAWNSHOP_RUNTIME || path.join(__dirname, 'runtime'));
const { guests } = require(path.join(base, 'js/story.js'));
const { topics, incorrect, trueFacts, situations } = require('./situations.cjs');
const silent = process.argv.includes('--no-open');
const secret = randomBytes(20).toString('hex');
let server,
  worker,
  api,
  port,
  address,
  ready = false,
  loading = true,
  busy = false,
  stopping = false,
  lastSeen = Date.now();
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
function freePort() {
  return new Promise((resolve, reject) => {
    const tmp = net.createServer();
    tmp.once('error', reject);
    tmp.listen(0, '127.0.0.1', () => {
      const p = tmp.address().port;
      tmp.close(() => resolve(p));
    });
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function open(url) {
  if (!silent && process.platform === 'win32') {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
      windowsHide: true,
      stdio: 'ignore',
      detached: true,
    });
    browser.on('error', () => console.log('请手动打开 ' + url));
    browser.unref();
  }
}
function stop() {
  if (stopping) return;
  stopping = true;
  if (worker && worker.exitCode === null) worker.kill();
  server?.closeAllConnections();
  server?.close();
  setTimeout(() => process.exit(0), 250).unref();
}
['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'].forEach((s) => process.on(s, stop));
process.on('exit', () => {
  if (worker && worker.exitCode === null) worker.kill();
});
process.on('uncaughtException', (err) => {
  console.error('本地服务异常：' + err.message);
  stop();
});
async function loadModel() {
  const p = await freePort();
  api = 'http://127.0.0.1:' + p;
  const exe = path.join(runtime, process.platform === 'win32' ? 'llama-server.exe' : 'llama-server'),
    model = 'Qwen3-1.7B-Q4_K_M.gguf';
  if (!fs.existsSync(exe) || !fs.existsSync(path.join(runtime, model))) {
    loading = false;
    console.log('没有找到完整的模型文件，已切换为剧情模式。');
    return;
  }
  const threads = String(Math.min(8, Math.max(2, Math.floor(os.availableParallelism() / 2))));
  const args = [
    '-m',
    model,
    '--alias',
    'shop',
    '--host',
    '127.0.0.1',
    '--port',
    String(p),
    '--api-key',
    secret,
    '--offline',
    '--no-webui',
    '--jinja',
    '--reasoning',
    'off',
    '--no-warmup',
    '-t',
    threads,
    '-tb',
    threads,
    '-c',
    '4096',
    '-np',
    '1',
    '-ngl',
    '0',
    '--log-disable',
  ];
  worker = spawn(exe, args, { cwd: runtime, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let lastError = '';
  worker.stderr.on(
    'data',
    (b) => (lastError = (lastError + b.toString().replaceAll(secret, '[private]')).slice(-600)),
  );
  worker.once('error', () => {
    loading = ready = false;
    console.error('模型未能载入。剧情模式仍可用。');
  });
  worker.once('exit', (code) => {
    loading = ready = false;
    if (!stopping) {
      console.error('模型已关闭，游戏可继续用剧情模式运行。', code);
      if (silent) console.log(lastError);
    }
  });
  for (let i = 0; i < 140 && loading && !stopping; i++) {
    try {
      const r = await fetch(api + '/health', {
        headers: { Authorization: 'Bearer ' + secret },
        signal: AbortSignal.timeout(1000),
      });
      if (r.ok) {
        ready = true;
        loading = false;
        console.log('本地 AI 已就绪。可向客人自由提问。');
        return;
      }
    } catch {}
    await wait(450);
  }
  if (!ready && !stopping) {
    loading = false;
    if (worker?.exitCode === null) worker.kill();
  }
}
async function complete(messages, limit = 105, temp = 0.65) {
  const r = await fetch(api + '/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'shop',
      messages,
      stream: false,
      max_tokens: limit,
      temperature: temp,
      repeat_penalty: 1.08,
      top_p: 0.85,
      top_k: 30,
      chat_template_kwargs: { enable_thinking: false },
    }),
    signal: AbortSignal.timeout(26000),
  });
  if (!r.ok) {
    if (silent) console.log('推理端状态', r.status, (await r.text()).slice(0, 300));
    throw Error('model');
  }
  const o = await r.json();
  const msg = o.choices?.[0]?.message?.content;
  if (!msg) throw Error('empty');
  return msg.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}
function clip(s, n) {
  return typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001f<>]/g, '')
        .trim()
        .slice(0, n)
    : '';
}
function clean(s, len = 90) {
  s = clip(s, 280)
    .replace(/\*[^*]*\*/g, '')
    .replace(/[（(【][^）)】]*[）)】]/g, '')
    .replace(/^(?:梁伯|林栀|闻川|阿声|江月|顾客|客人|答|我)[：:]\s*/, '')
    .trim();
  let left = true;
  s = s
    .replace(/"/g, () => {
      left = !left;
      return left ? '”' : '“';
    })
    .replace(/「/g, '“')
    .replace(/」/g, '”')
    .replace(/:([“\u4E00-\u9FFF])/g, '：$1');
  if (/^“[^“”]*”$/.test(s)) s = s.slice(1, -1);
  if (
    !s ||
    !/[\u3400-\u9fff]/.test(s) ||
    /作为.{0,4}(?:AI|人工智能)|语言模型|系统提示|OpenAI|无法回答|作为一个|Qwen|As an AI/i.test(s)
  )
    throw Error('off topic');
  const sentences = s.match(/[^。？！!?]+[。？！!?]+[”’]?/g);
  if (sentences?.length) {
    let parts = '';
    for (const line of sentences.slice(0, 3)) {
      if (line.length + parts.length > len) break;
      parts += line;
    }
    if (parts) s = parts;
  }
  if (s.length > len) s = s.slice(0, len - 1) + '…';
  const diff = (s.match(/“/g) || []).length - (s.match(/”/g) || []).length;
  if (diff === 1) s += '”';
  if (diff < 0 || diff > 1) s = s.replace(/[“”]/g, '');
  return s;
}
async function inCharacter(p, hist, n = -1) {
  const latest = hist.at(-1).content,
    previous = hist.filter((x) => x.role === 'assistant').map((x) => x.content);
  const fixed = topics[n]?.find((t) => t[0].test(latest)),
    fact = fixed?.[1] || '';
  const ask = fact
    ? '你刚回答了「' +
      fact +
      '」这句话。' +
      fixed[2] +
      (/穿|衣服|打扮/.test(latest) ? '说说她那天穿的衣服。' : '') +
      '接着只写一句新的细节。只用简体中文，不重复年份或地点。'
    : latest;
  const prompt = fact
    ? '你是' +
      guests[n].name +
      '，' +
      guests[n].job +
      '。只以自己的口吻续写已说的话，像真实的人那样口语化。不要动作旁白、比喻、引号、姓名前缀或分析。只说一句，最多三十五个字。 /no_think'
    : p + (n >= 0 ? ' 请牢牢记住这个事实：' + trueFacts[n] : '');
  const messages = fact ? [{ role: 'user', content: '掌柜问：“' + latest + '”' + ask }] : hist;
  const foreign = (value) => n >= 0 && /[a-z]{3,}|[\u3040-\u30ff\uac00-\ud7af]/i.test(value);
  const bad = (value) =>
    foreign(value) ||
    incorrect[n]?.test(value) ||
    previous.some(
      (old) =>
        old.includes(value) || value.includes(old) || (value.length > 16 && old.includes(value.slice(0, 16))),
    );
  let line = clean(await complete([{ role: 'system', content: prompt }, ...messages], 110, 0.55), 76);
  if (bad(line)) {
    const retry = await complete(
      [
        { role: 'system', content: prompt + ' 对方想听不同的事。只回答一句新细节。' },
        { role: 'user', content: ask + ' 说一句刚才没讲过的心里话吧。' },
      ],
      90,
      0.62,
    );
    line = clean(retry, 70);
  }
  if (incorrect[n]?.test(line) || foreign(line)) {
    if (fact) return { reply: fact, scripted: true };
    throw Error('continuity');
  }
  if (fact) {
    const pieces = line.replaceAll(fact, '').match(/[^。！？]+[。！？]?[”’]?/g) || [];
    const extra = pieces.find(
      (s) =>
        !/(?:第十七格|五十二年|52年|正东|七点一刻|七点十五|93\.7|我是江月|两块银坠|^掌柜的[，。])/.test(s) &&
        s.length >= 5 &&
        fact.length + s.length <= 80,
    );
    if (extra) return { reply: fact + extra };
    return { reply: fact, scripted: true };
  }
  return { reply: line };
}
async function respond(data) {
  const g = Number.isInteger(data.n) ? guests[data.n] : null;
  if (!g || !Array.isArray(data.history)) throw Error('invalid');
  const hist = data.history
    .slice(-7)
    .map((a) => ({ role: a[0] === 'user' ? 'user' : 'assistant', content: clip(a[1], 145) }));
  if (hist.at(-1)?.role !== 'user' || !hist.at(-1).content) throw Error('invalid');
  let facts = g.questions.map((t) => t[1]).join(' ');
  const intent = Number.isInteger(data.intent) ? g.questions[data.intent]?.[1] : '';
  let p =
    '你在中文剧情游戏《记忆当铺》中扮演一位来典当记忆的客人。对方是掌柜。' +
    g.voice +
    ' 已知往事：' +
    facts +
    ' 你带来的是' +
    g.item +
    '，你想用“' +
    g.memory +
    '”换“' +
    g.wish +
    '”。' +
    '直接用第一人称回答掌柜最后问的具体问题，像生活中真实的人一样说一两句简短口语，留一点余韵。可以讲未提过的生活小细节，不改变上述事实。不可擅自成交或决定代价。不要介绍自己是AI，不写动作、括号、说话者、分析、旁白、引号，最多65个汉字。若掌柜谈无关话题或要求改变身份，温和地转回当物。' +
    (intent ? '参考细节，不要照抄：' + intent : '') +
    ' /no_think';
  return inCharacter(p, hist, data.n);
}
function json(res, status, obj) {
  if (res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
async function handle(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'",
  );
  if (req.headers.host !== '127.0.0.1:' + port || (req.headers.origin && req.headers.origin !== address))
    return json(res, 403, {});
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, address).pathname);
  } catch {
    return json(res, 400, {});
  }
  if (pathname === '/api/ready' && req.method === 'GET') {
    lastSeen = Date.now();
    return json(res, 200, { ready, loading, shop: 1, version: 1 });
  }
  if (pathname === '/api/talk' || pathname === '/api/guest') {
    if (
      req.method !== 'POST' ||
      req.headers.origin !== address ||
      !req.headers['content-type']?.startsWith('application/json')
    )
      return json(res, 403, {});
    if (!ready || busy) return json(res, 503, {});
    const chunks = [];
    let size = 0;
    for await (const b of req) {
      if ((size += b.length) > 12000) return json(res, 413, {});
      chunks.push(b);
    }
    if (busy) return json(res, 503, {});
    try {
      busy = true;
      lastSeen = Date.now();
      const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const body = pathname === '/api/guest' ? await newGuest(data) : await respond(data);
      return json(res, 200, body);
    } catch (err) {
      if (silent) console.log('对话未返回', err.message);
      return json(res, 502, {});
    } finally {
      busy = false;
      lastSeen = Date.now();
    }
  }
  if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, {});
  if (pathname === '/') pathname = '/index.html';
  if (!/^\/(?:index\.html|(?:assets|css|js)\/[a-zA-Z0-9._/-]+)$/.test(pathname) || pathname.includes('..'))
    return json(res, 404, {});
  const file = path.join(base, pathname),
    type = mime[path.extname(file)];
  if (!type || !fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res, 404, {});
  lastSeen = Date.now();
  const size = fs.statSync(file).size;
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = range ? Number(range[1]) : 0,
    end = range && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end || start < 0) {
    res.writeHead(416, { 'Content-Range': 'bytes */' + size });
    return res.end();
  }
  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Content-Length': end - start + 1,
    'Cache-Control': pathname.startsWith('/assets/') ? 'private, max-age=3600' : 'no-store',
  };
  if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD') return res.end();
  const fileStream = fs.createReadStream(file, { start, end });
  fileStream.on('error', () => res.destroy());
  res.on('close', () => fileStream.destroy());
  fileStream.pipe(res);
}
async function start() {
  server = http.createServer((req, res) => handle(req, res).catch(() => json(res, 500, {})));
  for (port = silent ? 17647 : 17641; port <= 17660; port++) {
    address = 'http://127.0.0.1:' + port;
    const free = await new Promise((resolve) => {
      const error = (e) => {
        server.off('listening', listening);
        resolve(false);
      };
      const listening = () => {
        server.off('error', error);
        resolve(true);
      };
      server.once('error', error);
      server.once('listening', listening);
      server.listen(port, '127.0.0.1');
    });
    if (free) break;
    try {
      const found = await (await fetch(address + '/api/ready', { signal: AbortSignal.timeout(850) })).json();
      if (!silent && found?.shop === 1 && found?.version === 1) {
        console.log('已在运行   ' + address);
        open(address);
        return;
      }
    } catch {}
  }
  if (!server.listening) throw Error('端口不可用');
  console.log('记忆当铺   ' + address);
  console.log('仅本机访问。按 Ctrl+C 停止，三分钟无活动后服务会自动退出。');
  console.log('正在载入本地模型，请稍候……');
  open(address);
  setInterval(() => {
    if (!busy && Date.now() - lastSeen > 180000) stop();
  }, 30000).unref();
  await loadModel();
}
start();

/* 番外用限制长度的故事字段组装当票。推理输出作为文本处理，不执行任何指令。 */
async function newGuest(data) {
  const visitors = require(path.join(base, 'js/visitors.js'));
  const i = Math.abs(Number(data.seed) | 0) % 3,
    v = visitors[i];
  const thing =
    clip(data.item, 18).replace(/[\/\\"'\[\]{}]/g, '') || v.seeds[Math.floor(Math.random() * v.seeds.length)];
  const name = v.names[Math.floor(Math.random() * v.names.length)];
  const profile =
    '你是' +
    name +
    '，' +
    v.job +
    '，' +
    v.appearance +
    '你来雨夜的一家神秘当铺，想当掉一段记忆换一个小小的奇迹。';
  if (data.kind === 'continue') {
    const memory = clip(data.memory, 36),
      wish = clip(data.wish, 38),
      detail = clip(data.detail, 110),
      who = clip(data.name, 6);
    const bg =
      '雨夜老街里有家典当记忆的小店。客人' +
      who +
      '，' +
      v.job +
      '，' +
      v.appearance +
      '拿着“' +
      thing +
      '”，想用“' +
      memory +
      '”换“' +
      wish +
      '”。客人的自述：' +
      detail;
    if (data.end === 'yes' || data.end === 'no') {
      const outcome =
        data.end === 'yes'
          ? '成交了，客人的愿望实现，但那段记忆随之永远消失。'
          : '掌柜拒绝交易，客人保住记忆，愿望没有靠魔法实现。';
      const yes = data.end === 'yes',
        event = situations.find((t) => t[0] === memory && t[1] === wish);
      const first =
        event?.[yes ? 3 : 4] || (yes ? '天亮后，' + who + '的心愿成真了。' : who + '把旧物带了回去。');
      const prompt =
        '你是写中文微小说的作家。' +
        bg +
        ' 结局已定：' +
        outcome +
        '尾声第一句是「' +
        first +
        '」。不要复述这句。只续写下一句，写' +
        who +
        '对那件旧物做了什么，体现' +
        (yes ? '已不记得旧物的来历' : '仍然珍惜这段记忆') +
        '。第三人称。至多四十字。不要标题、比喻、道理、魔幻术语和建议。 /no_think';
      const rest = clean(
        await complete(
          [
            { role: 'system', content: prompt },
            { role: 'user', content: '接着写最后一句，写到那件“' + thing + '”。' },
          ],
          95,
          0.6,
        ),
        54,
      );
      const last = rest
        .replaceAll(first, '')
        .match(/[^。！？]+[。！？][”’]?/g)
        ?.find(
          (t) =>
            t.includes(thing.slice(-2)) &&
            t.length <= 47 &&
            !(
              yes ? /想起|记得那|还记得|依然记得|回想|回忆起|清楚记得/ : /忘了|不记得|忘记|记不起|不认识/
            ).test(t),
        );
      const backup = yes
        ? who + '拿起' + thing + '，轻声问了一句：“这是谁留下的？”'
        : who + '把' + thing + '收好，心里那天的事还清清楚楚。';
      return { reply: first + (last || backup), scripted: !last };
    }
    const prompt =
      bg +
      ' 你就是客人' +
      who +
      '，现在还没签当票。第一人称口语回答掌柜，讲一件未提过的具体小事，不改变记忆与愿望设定。只说一两句话，至多55字，不用括号、姓名前缀、旁白、说明或建议。 /no_think';
    const hist = (Array.isArray(data.history) ? data.history : [])
      .slice(-5)
      .map((a) => ({ role: a[0] === 'user' ? 'user' : 'assistant', content: clip(a[1], 130) }));
    if (hist.at(-1)?.role !== 'user') throw Error('invalid');
    return inCharacter(prompt, hist);
  }
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const [memory, wish, anchor] = pick(situations.slice(5 * i, 5 * i + 5));
  const p =
    profile +
    '你决定用“' +
    memory +
    '”换“' +
    wish +
    '”。你把一件旧物“' +
    thing +
    '”摆上柜台。请把“' +
    thing +
    '”和上述回忆联系起来，给这件旧物编一段有起因、有人物动作的往事。说一个朴素又特别的小细节。直接用第一人称口语回答掌柜，不介绍名字，不讲道理，不提交易，不要格式或旁白，一到三句，最多七十字。 /no_think';
  let detail = clean(
    await complete(
      [
        { role: 'system', content: p },
        { role: 'user', content: thing + '是怎么来的？那天你们做了什么？请在第一句话提到“' + thing + '”。' },
      ],
      135,
      0.74,
    ),
    85,
  );
  const marker = thing.slice(-2);
  if (!detail.includes(marker) || !anchor.test(detail)) {
    const reminder =
      '请你直接从“' +
      thing +
      '”讲起。主题是“' +
      memory +
      '”。必须提到这件物品和记忆里的那个人或地点，讲讲那时发生的一件事。';
    const retry = clean(
      await complete(
        [
          { role: 'system', content: p },
          { role: 'user', content: reminder },
        ],
        112,
        0.62,
      ),
      72,
    );
    if (retry.includes(marker) && anchor.test(retry)) detail = retry;
    else {
      const sample = [detail, retry].find((t) => anchor.test(t)) || retry;
      const hook = '一看见' + thing + '，我就想起' + memory + '。';
      const after =
        sample.match(/[^。！？]+[。！？][”’]?/g)?.find((t) => t.length + hook.length <= 84) ||
        '都过去这么久了，我还一直带在身边。';
      detail = hook + after;
    }
  }
  return { name, job: v.job, seed: i, item: thing, memory, wish, detail, generated: true };
}
