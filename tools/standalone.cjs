'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert');
const root = path.resolve(__dirname, '..'),
  game = root;
const read = (name) => fs.readFileSync(path.join(game, name), 'utf8');
const dest = path.join(root, 'dist', 'memory-pawnshop.html');
fs.mkdirSync(path.dirname(dest), { recursive: true });
let html = read('index.html'),
  js = [],
  css = [],
  media = {},
  license = ['LICENSE\n' + read('LICENSE')];
const mime = { '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
for (const local of fs.readdirSync(path.join(game, 'assets'), { recursive: true }).sort()) {
  const relative = 'assets/' + local.replaceAll('\\', '/'),
    ext = path.extname(relative);
  if (mime[ext]) media[relative] = [mime[ext], fs.readFileSync(path.join(game, relative)).toString('base64')];
  else if (ext === '.txt') license.push(relative + '\n' + read(relative));
}
html = html
  .replace(/<link rel="stylesheet" href="(.*?)">/g, (_, url) => {
    css.push(read(url));
    return '';
  })
  .replace(/<script defer src="(.*?)"><\/script>/g, (_, url) => {
    js.push(read(url));
    return '';
  })
  .replace(
    'href="assets/lantern.svg"',
    'href="data:image/svg+xml;base64,' + media['assets/lantern.svg'][1] + '"',
  )
  .replace('</head>', '<style>html,body{background:#081224;color:#ffecc0}</style></head>');
delete media['assets/lantern.svg'];
const safe = (v) => JSON.stringify(v).replace(/<\/script/gi, '<\\/script');
const loader =
  '(function(){const assets=window.PawnMedia={};for(const [n,[type,data]] of Object.entries(' +
  safe(media) +
  ')){const bin=atob(data), bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);assets[n]=URL.createObjectURL(new Blob([bytes],{type}))}const style=document.createElement("style");style.textContent=' +
  safe(css.join('\n')) +
  '.replace(/\\.\\.\\/(assets\\/[a-zA-Z0-9_./-]+)/g,(_,url)=>assets[url]);document.head.append(style)})();';
const content =
  '<script>' + loader + '</script>\n' + js.map((code) => '<script>\n' + code + '\n</script>').join('\n');
const about =
  '<script type="text/plain" id="licenses">' +
  license.join('\n').replace(/<\/script/gi, '<\\/script') +
  '</script>';
html = html.replace('</body>', () => content + '\n' + about + '\n</body>');
assert(js.length === 5 && css.length === 3);
fs.writeFileSync(dest, html);
console.log(
  'dist/memory-pawnshop.html',
  fs.statSync(dest).size,
  'bytes',
  Object.keys(media).length,
  'assets',
);
