(function () {
  'use strict';
  const { ico, relic, weather } = Art;
  const { guests, endings, choices, commit, fresh, advance, ending } = Story;
  const asset = (url) => globalThis.PawnMedia?.[url] || url;
  const flashArt = (i) =>
    '<figure class="flash-art"><img src="' +
    asset('assets/art/memory' + i + '.png') +
    '" alt="' +
    [
      '清晨的厨房和一把空着的小板凳',
      '照相馆玻璃里父亲的身影',
      '雨中等船的人和黑猫',
      '窗台上的收音机与半月银坠',
      '合拢的银坠与黑猫的爪印',
    ][i] +
    '"></figure>';
  const $ = (sel) => document.querySelector(sel),
    $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const app = $('#app'),
    stage = $('#stage'),
    sheet = $('#sheet'),
    tools = $('#tools'),
    notice = $('#notice');
  const key = 'memory.pawnshop.1';
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
    );
  const mod = (i, n) => ((i % n) + n) % n,
    unique = (a, n) => {
      if (!a.includes(n)) a.push(n);
    };
  function restore() {
    let d = {};
    try {
      d = JSON.parse(localStorage.getItem(key)) || {};
    } catch {}
    const archive = {
      cat: false,
      items: [],
      ends: [],
      visited: [],
      extra: [],
      visit: null,
      previous: -1,
      ...d.archive,
    };
    const prefs = {
      volume: 55,
      music: 66,
      ambient: 52,
      sfx: 65,
      mute: false,
      speed: 1,
      reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
      ...d.prefs,
    };
    const v = d.game;
    const ok =
      v &&
      Number.isInteger(v.n) &&
      guests[v.n] &&
      Array.isArray(v.records) &&
      Array.isArray(v.solved) &&
      Array.isArray(v.seen) &&
      Array.isArray(v.talk) &&
      Array.isArray(v.dials) &&
      ['visit', 'receipt', 'end'].includes(v.phase) &&
      v.records.length === v.n + (v.phase === 'visit' ? 0 : 1) &&
      v.records.every((r, i) => r && [0, 1, 2, 3].includes(r.mode) && (i === 4 || r.mode !== 3));
    return { game: ok ? v : null, archive, prefs };
  }
  let { game, archive, prefs } = restore();
  let screen = 'home',
    menuIndex = 0,
    modal = '',
    modalArg = null,
    returnTo = null,
    noticeTimer,
    storageError = false;
  let chatBusy = false,
    chatError = '',
    chatDraft = '',
    controller = null,
    aiState = 'offline',
    typing = null,
    typeTimer = 0;
  let bonus = false,
    visitorRequest = null,
    visitorBusy = false;
  const animate = weather($('#weather'), app);
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ game, archive, prefs }));
      storageError = false;
    } catch {
      if (!storageError) toast('浏览器无法保存进度。本次仍可继续游玩。');
      storageError = true;
    }
  }
  function toast(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.hidden = false;
    noticeTimer = setTimeout(() => (notice.hidden = true), 2700);
  }
  const sound = (() => {
    const bank = {};
    let unlocked = false;
    function init() {
      if (!unlocked) {
        for (const name of ['rain', 'theme', 'bell', 'stamp']) {
          const el = new Audio(asset('assets/audio/' + name + '.mp3'));
          el.loop = ['rain', 'theme'].includes(name);
          el.preload = 'auto';
          bank[name] = el;
        }
        unlocked = true;
        mix();
      }
    }
    function mix() {
      if (!unlocked) return;
      const v = prefs.mute || document.hidden ? 0 : prefs.volume / 100;
      bank.rain.volume =
        ((v * prefs.ambient) / 100) * (screen === 'dawn' ? 0 : screen === 'guest' ? 0.63 : 1);
      bank.theme.volume = (v * prefs.music) / 100;
      bank.bell.volume = ((v * prefs.sfx) / 100) * 0.81;
      bank.stamp.volume = (v * prefs.sfx) / 100;
      for (const el of [bank.rain, bank.theme]) {
        if (el.volume > 0 && el.paused) el.play().catch(() => {});
        else if (!el.volume && !el.paused) el.pause();
      }
    }
    function fx(name) {
      init();
      if (!bank[name] || !bank[name].volume) return;
      bank[name].currentTime = 0;
      bank[name].play().catch(() => {});
    }
    document.addEventListener('visibilitychange', mix);
    return { mix, init, fx };
  })();
  function applyPrefs() {
    app.classList.toggle('no-motion', prefs.reduce);
    animate(prefs.reduce);
    sound.mix();
  }
  function switchTo(name) {
    screen = name;
    app.dataset.screen = name;
    sound.mix();
    notice.hidden = true;
    toolRow();
  }
  const titleBtn = (id, icon, txt, i) =>
    '<button class="menu-button' +
    (i === menuIndex ? ' active' : '') +
    '" data-do="' +
    id +
    '" data-index="' +
    i +
    '">' +
    ico(icon) +
    '<span class="label">' +
    txt +
    '</span><i></i>' +
    ico('play', 'pointer') +
    '</button>';
  function pix(doWhat, txt, icon = '', cls = '', extra = '') {
    return (
      '<button class="pix ' +
      cls +
      '" data-do="' +
      doWhat +
      '" ' +
      extra +
      '>' +
      (icon ? ico(icon) : '') +
      '<span>' +
      txt +
      '</span></button>'
    );
  }
  function tool(id, icon, label, word = '') {
    return (
      '<button class="tool' +
      (word ? ' word' : '') +
      '" data-do="' +
      id +
      '" aria-label="' +
      label +
      '" title="' +
      label +
      '">' +
      ico(icon) +
      word +
      '</button>'
    );
  }
  function toolRow() {
    const home = screen === 'home';
    const silent = prefs.mute || !prefs.volume,
      full = !!document.fullscreenElement;
    tools.innerHTML =
      (!home
        ? screen === 'guest'
          ? bonus
            ? tool('visitor-book', 'book', '散客当票')
            : tool('history', 'list', '交谈记录') + tool('collection', 'book', '记忆图鉴')
          : ''
        : '') +
      tool('sound', silent ? 'mute' : 'sound', silent ? '打开声音' : '关闭声音') +
      tool('settings', 'gear', '游戏设置') +
      (document.fullscreenEnabled
        ? tool('full', full ? 'shrink' : 'expand', full ? '退出全屏' : '进入全屏')
        : '') +
      (!home ? tool('home', 'home', '保存并返回主菜单') : '');
  }
  document.addEventListener('fullscreenchange', toolRow);
  function home() {
    stopType();
    cancelVisitor();
    bonus = false;
    closeModal();
    switchTo('home');
    menuIndex = 0;
    const running = game && game.phase !== 'end';
    const arr = [
      running ? ['continue', 'key', '继续营业'] : ['new', 'key', '开始营业'],
      ['collection', 'book', '记忆图鉴'],
      ['guide', 'scroll', '掌柜须知'],
    ];
    if (running) arr.splice(1, 0, ['restart', 'restart', '重新开局']);
    if (game?.phase === 'end') arr.push(['continue', 'moon', '上次结局']);
    stage.innerHTML =
      '<section class="start-menu ' +
      (arr.length === 4 ? 'loaded' : '') +
      '" aria-label="主菜单">' +
      '<h1 class="logo"><span>记忆当铺</span><b aria-hidden="true"><i>夜<br>当</i></b></h1>' +
      '<div class="stars">' +
      ico('star') +
      ico('star') +
      ico('star') +
      '</div>' +
      '<div class="subtitle">' +
      ico('star') +
      'MEMORY PAWNSHOP' +
      ico('star') +
      '</div>' +
      '<p class="tagline">万物皆有价，唯独遗忘无法赎回。</p>' +
      '<nav class="menu-list">' +
      arr.map((a, i) => titleBtn(...a, i)).join('') +
      '</nav></section>' +
      '<button id="cat" data-do="cat" class="' +
      (archive.cat ? 'known' : '') +
      '" aria-label="摸摸门口的黑猫"></button>' +
      '<button class="side-link" data-do="visitor">' +
      ico('star') +
      '雨夜来客<small id="extra-badge">' +
      (aiState === 'online' ? 'AI' : '番外') +
      '</small></button>' +
      '<div class="hints"><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 确认</span></div>';
  }
  function selectMenu(i, focus = false) {
    const items = $$('.menu-button');
    if (!items.length) return;
    menuIndex = mod(i, items.length);
    items.forEach((e, j) => e.classList.toggle('active', j === menuIndex));
    if (focus) items[menuIndex].focus({ preventScroll: true });
  }
  stage.addEventListener('pointerover', (e) => {
    const inMenu = e.target.closest('.menu-button');
    if (inMenu) selectMenu(+inMenu.dataset.index);
  });
  stage.addEventListener('focusin', (e) => {
    if (e.target.matches('.menu-button')) selectMenu(+e.target.dataset.index);
  });
  function showModal(id, title, inner, arg = null, cls = '') {
    if (!sheet.open) returnTo = document.activeElement;
    modal = id;
    modalArg = arg;
    sheet.className = 'sheet ' + cls;
    sheet.innerHTML =
      '<div class="sheet-frame"><div class="sheet-in">' +
      '<header class="sheet-heading"><h2 id="sheet-title">' +
      ico('star') +
      title +
      '</h2><button class="close" data-do="close" title="关闭" aria-label="关闭">' +
      ico('close') +
      '</button></header>' +
      '<div class="sheet-body">' +
      inner +
      '</div></div></div>';
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    const focus = sheet.querySelector('[data-focus]') || sheet.querySelector('.close');
    focus?.focus({ preventScroll: true });
  }
  function closeModal() {
    if (!sheet.open) return;
    if (modal === 'chat' && $('#reply')) chatDraft = $('#reply').value;
    if (modal === 'visitor-wait') cancelVisitor();
    modal = '';
    modalArg = null;
    sheet.close();
    sheet.innerHTML = '';
    if (returnTo?.isConnected && returnTo !== document.body) returnTo.focus({ preventScroll: true });
    returnTo = null;
  }
  sheet.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeModal();
  });
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) {
      const r = sheet.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        closeModal();
    }
  });
  function settings() {
    const slider = (key, txt) =>
      '<label class="slider"><span>' +
      txt +
      '</span><input type="range" min="0" max="100" value="' +
      prefs[key] +
      '" data-pref="' +
      key +
      '"><output>' +
      prefs[key] +
      '</output></label>';
    const group = (key, txt, choices, labels) =>
      '<div class="setting-row"><span>' +
      txt +
      '</span><div class="segments">' +
      choices
        .map(
          (v, i) =>
            '<button data-do="pref" data-key="' +
            key +
            '" data-val="' +
            v +
            '" aria-pressed="' +
            (prefs[key] === v) +
            '">' +
            labels[i] +
            '</button>',
        )
        .join('') +
      '</div></div>';
    showModal(
      'settings',
      '游戏设置',
      '<div class="settings">' +
        slider('volume', '总音量') +
        slider('music', '背景音乐') +
        slider('ambient', '雨声') +
        slider('sfx', '音效') +
        group('mute', '静音', [false, true], ['关闭', '开启']) +
        group('speed', '文字速度', [2, 1, 0], ['慢', '标准', '即显']) +
        group('reduce', '动态效果', [true, false], ['减少', '完整']) +
        '<p class="status-line" id="ai-status">' +
        statusText() +
        '</p>' +
        '<div class="foot-row">' +
        pix('guide', '掌柜须知', 'scroll') +
        pix('close', '完成', 'check', 'primary') +
        '</div></div>',
    );
  }
  function statusText() {
    return aiState === 'online'
      ? '本机 AI 已连接 · 可向客人自由提问'
      : aiState === 'waiting'
        ? '本机模型载入中 · 可先用剧情选项'
        : '剧情模式 · 固定问答与全部结局可用';
  }
  function guide() {
    showModal(
      'guide',
      '掌柜须知',
      '<div class="guide"><p class="lead">你忘了自己的名字，只记得要替晚归的人留一盏灯。今夜起，会有五位客人走进这里。</p>' +
        [
          ['talk', '听客人说话', '先聊聊。带有星标的问题藏着机关线索，想说的话也可以直接输入。'],
          ['search', '查看当物', '根据线索调整刻度，重现一段往事。解开的记忆会收入图鉴。'],
          [
            'fire',
            '开张当票',
            '收当得到一盏灯火，客人会忘记往事。退回不花灯火。解开当物后，你还可以替客人付一盏灯火。',
          ],
          ['moon', '留一条归途', '起初有两盏灯。试着解开全部五件当物，并为最后一夜留下两盏灯。'],
        ]
          .map(
            ([i, h, t]) =>
              '<div class="rule">' + ico(i) + '<div><h3>' + h + '</h3><p>' + t + '</p></div></div>',
          )
          .join('') +
        '<p class="fine">进度自动保存在当前浏览器。Esc 关闭面板，空格显示整句。门口那只黑猫，好像在等人。</p>' +
        '<div class="foot-row">' +
        pix('credits', '关于当铺', 'star') +
        pix('close', '知道了', 'check', 'primary') +
        '</div></div>',
    );
  }
  function credits() {
    showModal(
      'credits',
      '关于当铺',
      '<div class="guide"><p class="lead">记忆当铺　·　MEMORY PAWNSHOP</p><p>ksjiayu201　·　MIT License</p><p>用 AI 辅助创作的五夜互动叙事游戏。场景与角色由 ImageGen 生成，配乐和音效由 Sound 生成，使用缝合像素字体。</p><p>剧情模式依照关键词和预写故事回应。独立启动本机 AI 版后，自由提问由 Qwen3 在本机回答，预设对白和交易规则保持不变。</p><p class="fine">所有人物及故事均属虚构。图鉴会跨周目保留。</p><div class="foot-row">' +
        pix('guide', '返回须知', 'back') +
        '</div></div>',
    );
  }
  function resetPrompt() {
    showModal(
      'restart',
      '重新开局',
      '<div class="guide"><p>从第一夜重新开始会替换当前进度。已收集的记忆和结局会保留。</p><div class="foot-row">' +
        pix('close', '再等等') +
        pix('new', '重新开始', 'restart', 'primary') +
        '</div></div>',
    );
  }

  function stopType() {
    clearTimeout(typeTimer);
    if (typing) {
      typing.el.textContent = typing.text;
      typing = null;
    }
  }
  function say(text, animateIt) {
    stopType();
    let el = $('.dialogue-line');
    if (!el) return;
    el.classList.toggle('long-line', text.length > 64);
    el.setAttribute('aria-label', text);
    if (!animateIt || !prefs.speed || prefs.reduce) {
      el.textContent = text;
      return;
    }
    el.textContent = '';
    let chars = Array.from(text),
      i = 0;
    typing = { el, text };
    function next() {
      if (!typing) return;
      el.textContent += chars[i++];
      if (i >= chars.length) {
        typing = null;
        return;
      }
      typeTimer = setTimeout(next, prefs.speed * (/[。？！，……]/.test(chars[i - 1]) ? 90 : 26));
    }
    next();
  }
  function recordLine(by, text, kind = 'story') {
    game.talk.push({ n: game.n, by, text, kind });
    if (game.talk.length > 240) game.talk.splice(0, game.talk.length - 240);
  }
  function cancelAI() {
    if (controller) controller.abort();
    controller = null;
    chatBusy = false;
    chatDraft = '';
    chatError = '';
  }
  function begin() {
    cancelAI();
    game = fresh();
    arrive();
  }
  function arrive() {
    closeModal();
    cancelAI();
    const g = guests[game.n];
    unique(archive.visited, game.n);
    const echo = game.n ? guests[game.n - 1].echoes[game.records[game.n - 1].mode] : '';
    if (echo) recordLine(g.name, echo, 'echo');
    game.line = g.intro;
    game.speaker = g.name;
    recordLine(g.name, g.intro);
    game.echo = !!echo;
    save();
    visit(true);
    sound.fx('bell');
  }
  function visit(arriving = false, write = false) {
    if (!game) return home();
    if (game.phase === 'end') return showEnd();
    closeModal();
    switchTo('guest');
    const g = guests[game.n],
      n = game.n,
      receipt = game.phase === 'receipt',
      found = game.solved.includes(n);
    const echo = game.echo && n && !receipt ? guests[n - 1].echoes[game.records[n - 1].mode] : '';
    const line = echo || game.line || g.intro;
    stage.innerHTML =
      '<section class="scene visit' +
      (arriving ? ' arrive' : '') +
      '"><div class="night-bar">' +
      '<div class="night-info">' +
      ico('moon') +
      '<span>' +
      g.night +
      '</span><i></i><span>' +
      g.title +
      '</span></div>' +
      '<button class="oil" data-do="oil" aria-label="灯火 ' +
      game.oil +
      ' 盏，查看说明">' +
      ico('fire') +
      '灯火 <b>× ' +
      game.oil +
      '</b></button></div>' +
      '<div class="person"><img src="' +
      asset('assets/art/' + g.id + '.png') +
      '" alt="' +
      g.name +
      '的立绘" fetchpriority="high"></div>' +
      (!echo && !receipt
        ? '<button class="hotspot ' +
          (found ? 'found' : '') +
          '" data-do="inspect" aria-label="查看' +
          g.item +
          '">' +
          '<div class="glimmer"><div class="instrument">' +
          relic(n) +
          Instruments(n, game.dials[n]) +
          '</div>' +
          ico('star') +
          ico('star') +
          ico('star') +
          '</div><div class="item-tag">' +
          ico(found ? 'check' : 'search') +
          g.item +
          '</div></button>'
        : '') +
      '<article class="dialogue interactive"><div class="speaker"><strong>' +
      g.name +
      '</strong><small>' +
      g.job +
      '</small></div>' +
      '<div class="dialogue-content">' +
      (echo ? '<span class="overline">昨夜的回音</span>' : '') +
      '<p class="dialogue-line" data-do="finish"></p></div>' +
      '<div class="actions">' +
      (receipt
        ? '<span class="stamp-label">' +
          ico('check') +
          '当票已记入账本</span>' +
          pix('aftermath', '查看后续', 'next', 'primary')
        : echo
          ? pix('intro', '听听来意', 'next', 'primary')
          : pix('chat', '聊一聊', 'talk') +
            pix('inspect', found ? '重温记忆' : '查看当物', found ? 'bottle' : 'search') +
            pix('trade', '开当票', 'scroll', 'primary')) +
      '</div></article></section>';
    say(line, arriving || write);
  }
  function intro() {
    game.echo = false;
    save();
    visit(false, true);
  }
  function history() {
    const lines = game.talk
      .map((m, j) => {
        const section = j === 0 || m.n !== game.talk[j - 1]?.n;
        return (
          (section ? '<h3>' + guests[m.n].night + ' · ' + guests[m.n].title + '</h3>' : '') +
          '<div class="entry ' +
          (m.by === '我' ? 'me' : '') +
          '"><b>' +
          esc(m.by) +
          (m.kind === 'ai' ? '<small>本机 AI</small>' : '') +
          '</b><p>' +
          esc(m.text) +
          '</p></div>'
        );
      })
      .join('');
    showModal('history', '交谈记录', '<div class="timeline">' + lines + '</div>', null, 'wide');
    const b = $('.sheet-body');
    b.scrollTop = b.scrollHeight;
  }
  function collection(view = 'items') {
    const tab = (k, label) =>
      '<button data-do="shelf" data-k="' + k + '" aria-pressed="' + (view === k) + '">' + label + '</button>';
    let inner =
      '<div class="tabs segments">' +
      tab('items', '记忆碎片　' + archive.items.length + '/5') +
      tab('ends', '结局　' + archive.ends.length + '/5') +
      (game ? tab('log', '本轮账本') : '') +
      '</div>';
    if (view === 'items') {
      inner +=
        '<div class="keepsakes">' +
        guests
          .map((g, i) => {
            const known = archive.items.includes(i),
              met = archive.visited.includes(i);
            return (
              '<button class="shelf-entry ' +
              (known ? 'unlocked' : '') +
              '" data-do="fragment" data-n="' +
              i +
              '">' +
              (known ? relic(i) : met ? relic(i, 'fuzzy') : ico('lock')) +
              '<span><small>' +
              g.night +
              '</small><b>' +
              (known ? g.memory : met ? g.item : '尚未相遇') +
              '</b></span>' +
              ico(known ? 'next' : 'lock') +
              '</button>'
            );
          })
          .join('') +
        '<button class="shelf-entry cat-entry ' +
        (archive.cat ? 'unlocked' : '') +
        '" data-do="cat-info">' +
        ico('cat') +
        '<span><small>巷口</small><b>' +
        (archive.cat ? '等你回家的猫' : '一对小脚印') +
        '</b></span>' +
        ico(archive.cat ? 'next' : 'lock') +
        '</button></div>' +
        '<p class="fine">解开当物，就能收藏片段。这里保存你每轮游戏找到的记忆。</p>';
    } else if (view === 'ends') {
      inner +=
        '<div class="end-list">' +
        endings
          .map((e, i) => {
            const known = archive.ends.includes(i);
            return (
              '<button class="end-entry" data-do="ending-detail" data-n="' +
              i +
              '"><em>0' +
              (i + 1) +
              '</em>' +
              ico(known ? 'star' : 'lock') +
              '<span>' +
              (known ? e.name : '未解锁') +
              '</span><small>' +
              (known ? '再读一次' : '查看提示') +
              '</small>' +
              ico('next') +
              '</button>'
            );
          })
          .join('') +
        '</div>';
    } else {
      inner +=
        '<div class="ledger"><div class="ledger-total">' +
        ico('fire') +
        '灯火 ' +
        game.oil +
        '　' +
        ico('bottle') +
        '本轮记忆 ' +
        game.solved.length +
        '/5</div>' +
        (game.records.length
          ? game.records
              .map(
                (r, i) =>
                  '<article>' +
                  relic(i) +
                  '<div><h3>' +
                  guests[i].night +
                  ' · ' +
                  guests[i].name +
                  '　' +
                  r.label +
                  '</h3><p>' +
                  r.after +
                  '</p></div></article>',
              )
              .join('')
          : '<p class="fine">等第一位客人离开，账本上就会有字了。</p>') +
        '</div>';
    }
    showModal('collection', '记忆图鉴', inner, view, 'wide');
  }
  function detail(k, i) {
    const g = guests[i],
      e = endings[i];
    const item = k === 'items',
      opened = (item ? archive.items : archive.ends).includes(i);
    let title = item ? (opened ? g.memory : g.night) : opened ? e.name : '结局线索 · 0' + (i + 1);
    let txt = item
      ? opened
        ? g.flash
        : archive.visited.includes(i)
          ? '找' + g.name + '聊聊，留意有关' + g.item + '的线索，再打开当物还原它的刻度。'
          : '还有客人没进门。请在第' + ['一', '二', '三', '四', '五'][i] + '夜继续值守。'
      : opened
        ? e.text
        : e.tip;
    showModal(
      'detail',
      title,
      '<div class="guide centered">' +
        (item && opened ? flashArt(i) : ico(opened ? 'star' : 'lock', 'large')) +
        '<p class="readable">' +
        txt +
        '</p><div class="foot-row">' +
        pix('shelf', '返回图鉴', 'back', '', 'data-k="' + k + '"') +
        '</div></div>',
      null,
      item && opened ? 'wide' : '',
    );
  }
  function catInfo(clicked = false) {
    if (clicked) {
      archive.cat = true;
      save();
      $('#cat')?.classList.add('known');
    }
    showModal(
      'cat',
      archive.cat ? '门口的黑猫' : '一对小脚印',
      '<div class="guide centered">' +
        ico('cat', 'large') +
        '<p class="readable">' +
        (archive.cat
          ? '黑猫眯起眼睛，轻轻蹭了蹭你的指尖。它的项圈上挂着半张当票，背面是一串小小的爪印。'
          : '有一串小脚印，一直延伸到店门前的台阶上。回到主菜单，试着摸摸那里的客人。') +
        '</p>' +
        (archive.cat
          ? '<p class="fine">它会记得你。试着解开五件当物，至少替一位客人付灯火，再留一盏到最后。</p>'
          : '') +
        '<div class="foot-row">' +
        (clicked
          ? pix('close', '摸摸它', 'cat', 'primary')
          : pix('shelf', '返回图鉴', 'back', '', 'data-k="items"')) +
        '</div></div>',
    );
  }

  function chatInputLabel() {
    if (aiState === 'online') return '本机 AI · Qwen3-1.7B-Q4_K_M · 自由交谈';
    if (aiState === 'waiting') return 'AI 正在载入 · 当前使用剧情问答';
    return '剧情问答 · 识别与客人相关的关键词';
  }
  function chat(scroll = true) {
    const g = guests[game.n];
    const log = game.talk.filter((m) => m.n === game.n && m.kind !== 'echo');
    const msg = log
      .map(
        (m, i) =>
          '<article class="bubble ' +
          (m.by === '我' ? 'self' : '') +
          '"><span>' +
          esc(m.by) +
          (m.kind === 'ai' ? ' · 本机 AI' : '') +
          '</span><p>' +
          esc(m.text) +
          '</p></article>',
      )
      .join('');
    const chips = g.questions
      .map(
        ([q], i) =>
          '<button data-do="ask" data-i="' +
          i +
          '" ' +
          (chatBusy ? 'disabled' : '') +
          ' class="' +
          (game.seen.includes(i) ? 'asked' : '') +
          '">' +
          ico(game.seen.includes(i) ? 'check' : i ? 'talk' : 'star') +
          '<span>' +
          q +
          '</span></button>',
      )
      .join('');
    showModal(
      'chat',
      '与' + g.name + '交谈',
      '<div class="chat-rows"><div class="chat-log" aria-live="polite">' +
        msg +
        (chatBusy ? '<p class="thinking">' + g.name + '想了一会儿<span>...</span></p>' : '') +
        '</div>' +
        '<div class="prompts">' +
        chips +
        '</div>' +
        '<form id="chat-form" autocomplete="off"><label for="reply">' +
        chatInputLabel() +
        '</label>' +
        '<div><input maxlength="140" id="reply" placeholder="试着问问' +
        g.name +
        '…" value="' +
        esc(chatDraft) +
        '" ' +
        (chatBusy ? 'disabled' : '') +
        '><button type="submit" id="send" class="pix primary" ' +
        (chatBusy ? 'disabled' : '') +
        '>发送</button></div></form>' +
        '<div class="next-talk"><small>' +
        (chatError ? esc(chatError) : game.seen.includes(0) ? '当物线索已记下' : '★ 提问可获得线索') +
        '</small>' +
        pix('inspect', '查看' + g.item, 'search', '', '' + (chatBusy ? 'disabled' : '')) +
        '</div></div>',
      null,
      'chat-sheet',
    );
    if (scroll && $('.chat-log')) $('.chat-log').scrollTop = $('.chat-log').scrollHeight;
  }
  function matchIntent(text, n) {
    const tags = [
      [
        /慢|表|早饭|早餐|早上|几点|时刻|时间|线索|一刻/,
        /知道|同意|橘|妻|阿棠|老伴|太太|病|老婆/,
        /忘|名字|认不|怕|值|代价|后悔/,
      ],
      [/几|数字|格|胶|底片|相机|生日|线索/, /父亲|爸爸|样子|快门|眼/, /关|工作|拍照|店|忘|代价/],
      [/位置|方向|哪|罗盘|线索|方位|东西南北|码头/, /人|谁|孩子|灯|猫|等|雾/, /忘|接|怕|代价/],
      [/调|电台|频|磁带|收音|线索|数字|频道/, /舍|母亲|妈|晚安|声音|忘/, /找人|谁|姐姐|小满|名字/],
      [/月|银|拼|坠|线索|形状/, /为什么|当铺|哪|失散|家|我是谁/, /忘|记得|怕|以后|代价/],
    ];
    return tags[n].findIndex((r) => r.test(text));
  }
  function answerLocal(n, text, i) {
    const g = guests[n];
    const specific = [
      [
        [
          /相识|相遇|遇见|认识|初见|初次|相爱/,
          '五十二年前，她抱着块慢了十五分钟的表，来街口找我。我修好那天，她问我，往后能不能也替她上发条。',
        ],
        [/吃什么|做什么饭|爱吃|喜欢吃/, '她爱吃煎鸡蛋，边上要带一点焦。饭后再分一个橘子。'],
        [/哪家医院|住院|生病|现在在哪/, '阿棠在街那头的医院，靠窗那张床。她让我带个橘子回去。'],
        [/哪一年|多久|多少年|几年/, '整整五十年。上个月，她还嫌金婚的合影里我没把领子翻好。'],
      ],
      [
        [/父亲.*(走|死|去世|过世)|怎么走的/, '爸走了以后，我才发现相册里全是我，找不到一张他的正脸。'],
        [/第一张|第一回|第一次/, '我头一回拿相机，拍了爸半只手。他还高兴得给那张照片装了框。'],
      ],
      [
        [
          /为什么没|漏接|大雾|那天发生/,
          '那晚河面上白茫茫的，我以为岸边已经没人了。船离了岸，我才看见那盏小灯。',
        ],
        [/衣服|穿什么/, '隔着那么大的雾，只看见一件湿透的雨衣。'],
      ],
      [
        [/停播|关掉|为什么关/, '过了今晚，发射塔就要断电了。我想把最后一分钟留给一直等在收音机旁的人。'],
        [/几年|多久|多少年/, '十年。头回听她的寻人启事，我还在上初中。'],
      ],
      [
        [/爱吃|喜欢吃|枇杷/, '枇杷。你从来等不到它们黄透，吃得眼睛都眯起来了，还嘴硬说是甜的。'],
        [/你是谁|叫什么|你是我/, '小满，我是江月，你姐姐。十年前我们在第七码头走散了。'],
      ],
    ];
    const hit = specific[n].find(([pattern]) => pattern.test(text));
    if (hit) return hit[1];
    if (i >= 0) return g.questions[i][1];
    if (/你好|在吗|欢迎|您好|晚上好/.test(text))
      return [
        '晚上好。借个火，我这表盘小，看不清刻度了。',
        '你好，能把相机搁在这里吗？下了一路的雨。',
        '嗯。地上叫我踩湿了，真不好意思。',
        '晚上好。我是不是又说得跟播音似的？',
        '小满，你这声招呼和小时候一模一样。',
      ][n];
    if (/别|不当|拒绝|不换|保留|后悔|不要|留下|劝|值得|再想/.test(text)) return g.questions[2][1];
    if (/谁|名字|叫|介绍|职业/.test(text))
      return [
        '街坊都叫我梁伯。修了五十年表，头回碰着走得这么快的一天。',
        '我叫林栀，栀子花的栀。街角那家照相馆，是我家的。',
        '闻川。开渡船的。自己过了大半辈子的江，偏偏有一晚过不去。',
        '叫我阿声就成。你可能在夜里听过我的声音。',
        '我是江月。小满，以前每次下雨，都是我来接你。',
      ][n];
    if (/给你|代付|帮|灯火|帮忙|别的|办法/.test(text))
      return '你愿意帮忙？先看看我带来的' + g.item + '吧。' + g.questions[0][1];
    if (/记忆|想|愿望|换|来意|什么/.test(text)) return g.intro;
    if (/谢|再见|保重|加油|理解/.test(text)) return '谢谢你肯坐下来听我说。有些话我也是今天才敢讲。';
    return [
      '我没太听明白。你是想问这只表，还是问阿棠？',
      '我不太会讲别的。要不，说说我爸留下的那卷底片？',
      '这事我没想过。你要想听，我可以讲讲码头的事。',
      '抱歉，走神了。你刚才是在问电台，还是那位姐姐？',
      '那么久没见了，慢慢说。还记得咱俩的月亮吗？',
    ][n];
  }
  function deliverAnswer(msg, kind, intent) {
    if (intent >= 0) unique(game.seen, intent);
    recordLine(guests[game.n].name, msg, kind);
    game.line = msg;
    game.speaker = guests[game.n].name;
    save();
    chatBusy = false;
    controller = null;
    if (modal === 'chat') chat();
    if ($('.dialogue-line')) say(msg, false);
  }
  async function ask(text, preset = -1) {
    text = text.trim();
    if (!text || chatBusy || !game || game.phase !== 'visit') return;
    const n = game.n,
      g = guests[n];
    const intent = preset >= 0 ? preset : matchIntent(text, n);
    if (preset < 0) chatDraft = '';
    else chatDraft = $('#reply')?.value || '';
    chatError = '';
    recordLine('我', text);
    if (preset >= 0 || aiState !== 'online') {
      deliverAnswer(preset >= 0 ? g.questions[preset][1] : answerLocal(n, text, intent), 'story', intent);
      return;
    }
    const task = (controller = new AbortController());
    chatBusy = true;
    const timer = setTimeout(() => task.abort(), 28000);
    chat();
    try {
      const history = game.talk
        .filter((m) => m.n === n && m.kind !== 'echo')
        .slice(-7)
        .map((m) => [m.by === '我' ? 'user' : 'assistant', m.text]);
      const r = await fetch('/api/talk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ n, history, intent }),
        signal: task.signal,
      });
      if (!r.ok) throw Error('no reply');
      let { reply, scripted } = await r.json();
      if (typeof reply !== 'string' || !reply.trim()) throw Error('empty');
      if (controller === task) deliverAnswer(reply, scripted ? 'story' : 'ai', intent);
    } catch {
      if (controller === task) {
        chatError = '这次先用剧情对白回应';
        deliverAnswer(answerLocal(n, text, intent), 'story', intent);
        checkAI();
      }
    } finally {
      clearTimeout(timer);
    }
  }
  let aiTimer = null;
  async function checkAI() {
    if (!['127.0.0.1', 'localhost'].includes(location.hostname) || !location.protocol.startsWith('http'))
      return;
    clearTimeout(aiTimer);
    let previous = aiState;
    try {
      const r = await fetch('/api/ready', { cache: 'no-store', signal: AbortSignal.timeout(2700) });
      if (!r.ok) throw Error();
      const info = await r.json();
      aiState = info.shop === 1 ? (info.ready ? 'online' : info.loading ? 'waiting' : 'offline') : 'offline';
      if (info.shop === 1) aiTimer = setTimeout(checkAI, aiState === 'waiting' ? 1600 : 22000);
    } catch {
      aiState = 'offline';
      if (previous !== 'offline') aiTimer = setTimeout(checkAI, 12000);
    }
    if (previous !== aiState) {
      if ($('#extra-badge')) $('#extra-badge').textContent = aiState === 'online' ? 'AI' : '番外';
      if (modal === 'visitor-lobby') visitorLobby();
      if ($('#ai-status')) $('#ai-status').textContent = statusText();
      if ($('#chat-form label')) $('#chat-form label').textContent = chatInputLabel();
    }
  }

  function puzzle() {
    if (!game || game.phase !== 'visit' || game.echo) return;
    const n = game.n,
      g = guests[n],
      p = g.puzzle;
    if (game.solved.includes(n)) return memory();
    const pos = game.dials[n],
      known = game.seen.includes(0);
    const tick = p.values.map(() => '<i></i>').join('');
    showModal(
      'inspect',
      '查看' + g.item,
      '<div class="inspect"><div class="relic-view"><div class="instrument">' +
        relic(n) +
        Instruments(n, pos) +
        '</div>' +
        '<span class="signal" aria-hidden="true"></span></div><h3>' +
        p.label +
        '</h3>' +
        '<div class="tuner"><button class="stepper" data-do="move" data-dir="-1" aria-label="上一格">◀</button>' +
        '<div><small>' +
        p.unit +
        '</small><output for="dial" id="dial-value" aria-live="polite">' +
        p.values[pos] +
        '</output></div>' +
        '<button class="stepper" data-do="move" data-dir="1" aria-label="下一格">▶</button></div>' +
        '<div class="dial-track"><div class="ticks">' +
        tick +
        '</div><input id="dial" type="range" aria-label="' +
        p.action +
        '" min="0" max="' +
        (p.values.length - 1) +
        '" value="' +
        pos +
        '" aria-valuetext="' +
        p.values[pos] +
        '"></div>' +
        '<div id="tune-fb" aria-live="polite"></div><p class="tip">' +
        ico(known ? 'star' : 'talk') +
        (known ? p.hint : '还没有线索。先找' + g.name + '聊一聊，或试着调整刻度。') +
        '</p>' +
        '<div class="foot-row">' +
        pix('chat', '询问客人', 'talk') +
        pix('solve', '唤醒记忆', 'star', 'primary') +
        '</div></div>',
      null,
      'inspect-sheet',
    );
    updateDial(pos);
  }
  function updateDial(pos) {
    const n = game.n,
      p = guests[n].puzzle,
      d = $('#dial');
    if (!d) return;
    game.dials[n] = +pos;
    for (const panel of $$('.instrument .dials')) panel.outerHTML = Instruments(n, Number(pos));
    $('#dial-value').textContent = p.values[pos];
    d.value = pos;
    d.setAttribute('aria-valuetext', p.values[pos]);
    d.style.setProperty('--at', (100 * pos) / (p.values.length - 1) + '%');
    const delta = Math.abs(p.answer - pos);
    const feedback = $('#tune-fb');
    feedback.textContent =
      delta === 0 ? '光芒稳住了。试试唤醒记忆。' : delta === 1 ? '微光正在聚拢…' : '拖动刻度或按左右键调整';
    feedback.classList.toggle('tuned', !delta);
    $('.relic-view').style.setProperty('--power', Math.max(0.12, 1 - delta * 0.34));
    $('.relic-view').classList.toggle('ready', delta === 0);
    save();
  }
  function solve() {
    const n = game.n,
      p = guests[n].puzzle,
      delta = p.answer - game.dials[n];
    if (delta) {
      $('#tune-fb').textContent = delta > 0 ? '还差一点，再向右调。' : '转过头了，往左调一调。';
      return;
    }
    if (!game.solved.includes(n)) {
      sound.fx('bell');
      unique(game.solved, n);
      unique(archive.items, n);
      recordLine('记忆', guests[n].flash, 'flash');
      save();
      const hot = $('.hotspot'),
        action = $('.actions [data-do="inspect"]');
      if (hot) {
        hot.classList.add('found');
        $('.item-tag').innerHTML = ico('check') + guests[n].item;
      }
      if (action) action.innerHTML = ico('bottle') + '<span>重温记忆</span>';
    }
    memory();
  }
  function memory() {
    const n = game.n,
      g = guests[n];
    showModal(
      'memory',
      '记忆碎片 · ' + g.word,
      '<div class="memory-card centered">' +
        flashArt(n) +
        '<h3>' +
        g.memory +
        '</h3><p class="readable">' +
        g.flash +
        '</p><p class="collected">' +
        ico('check') +
        '已收入记忆图鉴　' +
        game.solved.length +
        ' / 5</p>' +
        '<div class="foot-row">' +
        pix('refresh', '回到柜台', 'back') +
        pix('trade', '开当票', 'scroll', 'primary') +
        '</div></div>',
      null,
      'wide',
    );
  }
  const costText = (k) => (k > 0 ? '灯火 +' + k : k < 0 ? '灯火 −' + -k : '灯火不变');
  function trade() {
    if (!game || game.phase !== 'visit' || game.echo) return;
    const n = game.n,
      g = guests[n];
    const rows = choices(game, archive.cat)
      .map(
        (o, i) =>
          '<button class="choice ' +
          (o.reason ? 'locked' : '') +
          '" data-do="select" data-m="' +
          i +
          '">' +
          ico(o.reason ? 'lock' : o.icon) +
          '<span><b>' +
          o.name +
          '</b><small>' +
          o.desc +
          '</small></span><em class="' +
          (o.cost > 0 ? 'gain' : '') +
          '">' +
          (o.reason || costText(o.cost)) +
          '</em>' +
          ico('next') +
          '</button>',
      )
      .join('');
    showModal(
      'trade',
      '开当票',
      '<div class="trade"><div class="slip">' +
        relic(n) +
        '<div><h3>' +
        g.name +
        ' · ' +
        g.item +
        '</h3><p>' +
        g.memory +
        '　换　' +
        g.wish +
        '</p></div></div>' +
        '<div class="choice-title"><span>如何处理这份记忆？</span><span>' +
        ico('fire') +
        '现有灯火 × ' +
        game.oil +
        '</span></div><div class="choices">' +
        rows +
        '</div>' +
        '<div class="foot-row">' +
        pix('close', '再想想', 'back') +
        (!game.solved.includes(n) ? pix('inspect', '先查看当物', 'search') : '') +
        '</div></div>',
      null,
      'wide',
    );
  }
  function selectChoice(m) {
    if (!game || game.phase !== 'visit' || game.echo) return;
    const g = guests[game.n],
      o = choices(game, archive.cat)[m];
    if (!o) return;
    if (o.reason) {
      if (!game.solved.includes(game.n)) return puzzle();
      return showModal(
        'locked',
        '暂时无法选择',
        '<div class="guide centered">' +
          ico('lock', 'large') +
          '<p class="readable">' +
          o.reason +
          '。' +
          (o.reason === '灯火不足'
            ? '可以先保留这件当物或改选另一种交易。'
            : '这条路和先前的决定有关，下次开局可以再试。') +
          '</p>' +
          '<div class="foot-row">' +
          pix('trade', '返回当票', 'back') +
          '</div></div>',
      );
    }
    showModal(
      'confirm',
      '在当票上盖印',
      '<div class="confirm centered">' +
        relic(game.n) +
        '<h3>' +
        o.name +
        '</h3>' +
        '<p class="readable">' +
        o.desc +
        '</p><p class="oil-change">' +
        ico('fire') +
        '灯火　' +
        game.oil +
        '　→　' +
        (game.oil + o.cost) +
        '</p>' +
        '<p class="fine">落印后，这一夜的决定就不能改了。</p><div class="foot-row">' +
        pix('trade', '再想想', 'back') +
        pix('commit', '确认落印', 'check', 'primary', 'data-m="' + m + '"') +
        '</div></div>',
      m,
    );
  }
  function sign(m) {
    if (modal !== 'confirm' || m !== modalArg || !commit(game, m, archive.cat)) return;
    cancelAI();
    sound.fx('stamp');
    recordLine('我', game.records[game.n].label, 'deal');
    recordLine(guests[game.n].name, game.line);
    save();
    visit(false, true);
  }
  function after() {
    if (game.phase !== 'receipt') return;
    const n = game.n,
      r = game.records[n],
      g = guests[n];
    showModal(
      'after',
      g.night + ' · ' + g.title,
      '<div class="after centered">' +
        relic(n) +
        '<h3>' +
        r.label +
        '</h3><p class="readable">' +
        r.after +
        '</p>' +
        '<p class="oil-change">' +
        ico('fire') +
        '剩余灯火 × ' +
        r.oil +
        '</p><div class="foot-row">' +
        pix('advance', n === 4 ? '翻到最后一页' : '迎接下一夜', 'moon', 'primary') +
        '</div></div>',
    );
  }
  function nextNight() {
    if (!game || game.phase !== 'receipt') return;
    closeModal();
    advance(game);
    if (game.phase === 'end') {
      unique(archive.ends, ending(game));
      save();
      showEnd();
    } else arrive();
  }
  function showEnd() {
    stopType();
    closeModal();
    cancelAI();
    const id = ending(game),
      e = endings[id];
    switchTo(e.day ? 'dawn' : 'end');
    stage.innerHTML =
      '<article class="end-page interactive"><div class="overline">' +
      ico('star') +
      '结局 0' +
      (id + 1) +
      ' / 05　·　' +
      e.tag +
      '</div>' +
      '<h1>' +
      e.name +
      '</h1><p>' +
      e.text +
      '</p><div class="end-stats"><span>' +
      ico('bottle') +
      '本轮记忆 ' +
      game.solved.length +
      ' / 5</span><span>' +
      ico('book') +
      '已见结局 ' +
      archive.ends.length +
      ' / 5</span></div>' +
      '<div class="foot-row">' +
      pix('ledger', '本轮账本', 'scroll') +
      pix('home', '返回主菜单', 'home', 'primary') +
      '</div></article>';
  }
  function oilInfo() {
    showModal(
      'oil',
      '柜台上的灯火',
      '<div class="guide centered">' +
        ico('fire', 'large') +
        '<p class="lead">现有灯火 × ' +
        game.oil +
        '　·　记忆碎片 ' +
        game.solved.length +
        '/5</p><p>每次收当，店里多一盏灯。退回当物不花灯。解开当物后，可以替客人付一盏灯火，保住他们的记忆。</p><p>最后一夜，集齐五段记忆、留下两盏灯，或许能照亮你回家的路。</p><div class="foot-row">' +
        pix('close', '明白了', 'check', 'primary') +
        '</div></div>',
    );
  }

  document.addEventListener('pointerdown', sound.init, { once: true });
  document.addEventListener('click', async (e) => {
    const target = e.target.closest('[data-do]');
    if (!target || target.disabled || (sheet.open && !sheet.contains(target))) return;
    if (target.tagName === 'BUTTON') sound.init();
    const d = target.dataset,
      act = d.do;
    stopType();
    if (
      chatBusy &&
      ![
        'close',
        'home',
        'sound',
        'full',
        'settings',
        'history',
        'collection',
        'oil',
        'chat',
        'finish',
      ].includes(act)
    )
      cancelAI();
    switch (act) {
      case 'new':
        begin();
        break;
      case 'continue':
        visit(true);
        if (screen === 'guest') sound.fx('bell');
        break;
      case 'restart':
        resetPrompt();
        break;
      case 'home':
        cancelAI();
        if (game) save();
        home();
        break;
      case 'collection':
        collection();
        break;
      case 'shelf':
        collection(d.k);
        break;
      case 'ledger':
        collection('log');
        break;
      case 'fragment':
        detail('items', +d.n);
        break;
      case 'ending-detail':
        detail('ends', +d.n);
        break;
      case 'history':
        history();
        break;
      case 'cat':
        catInfo(true);
        break;
      case 'cat-info':
        catInfo();
        break;
      case 'visitor':
        visitorLobby();
        break;
      case 'visitor-roll':
        rollVisitor();
        break;
      case 'visitor-resume':
        showVisitor();
        break;
      case 'visitor-chat':
        visitorChat();
        break;
      case 'visitor-wish':
        if (archive.visit) {
          archive.visit.prologue = false;
          archive.visit.line = archive.visit.opening;
          save();
          showVisitor(true);
        }
        break;
      case 'visitor-question':
        visitorAsk(+d.i);
        break;
      case 'visitor-trade':
        visitorTrade();
        break;
      case 'visitor-sign':
        visitorSign(d.kind);
        break;
      case 'visitor-book':
        visitorBook();
        break;
      case 'close':
        closeModal();
        break;
      case 'guide':
        guide();
        break;
      case 'credits':
        credits();
        break;
      case 'settings':
        settings();
        break;
      case 'pref':
        prefs[d.key] = JSON.parse(d.val);
        save();
        applyPrefs();
        toolRow();
        for (const option of target.parentElement.children)
          option.setAttribute('aria-pressed', String(option === target));
        break;
      case 'sound':
        if (!prefs.volume) {
          prefs.volume = 55;
          prefs.mute = false;
        } else prefs.mute = !prefs.mute;
        save();
        toolRow();
        sound.mix();
        toast(prefs.mute ? '已静音' : '声音已开启');
        break;
      case 'full':
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {
          toast('此浏览器不支持全屏，可试试 F11。');
        }
        break;
      case 'oil':
        oilInfo();
        break;
      case 'intro':
        intro();
        break;
      case 'refresh':
        visit();
        break;
      case 'chat':
        chat();
        break;
      case 'ask':
        ask(guests[game.n].questions[+d.i][0], +d.i);
        break;
      case 'inspect':
        puzzle();
        break;
      case 'move':
        updateDial(mod(game.dials[game.n] + +d.dir, guests[game.n].puzzle.values.length));
        break;
      case 'solve':
        solve();
        break;
      case 'trade':
        trade();
        break;
      case 'select':
        selectChoice(+d.m);
        break;
      case 'commit':
        sign(+d.m);
        break;
      case 'aftermath':
        after();
        break;
      case 'advance':
        nextNight();
        break;
    }
  });
  sheet.addEventListener('input', (e) => {
    let el = e.target;
    if (el.id === 'dial') {
      updateDial(+el.value);
      return;
    }
    if (el.dataset.pref) {
      prefs[el.dataset.pref] = +el.value;
      el.nextElementSibling.textContent = el.value;
      toolRow();
      sound.mix();
      save();
    }
  });
  sheet.addEventListener('submit', (e) => {
    if (e.target.id === 'visitor-form') {
      e.preventDefault();
      rollVisitor();
      return;
    }
    if (e.target.id === 'visitor-ask') {
      e.preventDefault();
      if (!e.isComposing) visitorAsk(-1);
      return;
    }
    if (e.target.id !== 'chat-form') return;
    e.preventDefault();
    if (e.isComposing) return;
    if (!$('#reply').value.trim()) {
      $('#reply').focus();
      return;
    }
    ask($('#reply').value);
  });
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Enter' || e.code === 'Space' || e.key.startsWith('Arrow')) sound.init();
    if (sheet.open) {
      if (modal === 'inspect' && e.target.id !== 'dial' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        updateDial(
          mod(game.dials[game.n] + (e.key === 'ArrowRight' ? 1 : -1), guests[game.n].puzzle.values.length),
        );
        return;
      }
      if (modal === 'inspect' && e.target.id === 'dial' && e.key === 'Enter') {
        e.preventDefault();
        solve();
      }
      return;
    }
    if (screen === 'home' && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      selectMenu(menuIndex + (e.key === 'ArrowDown' ? 1 : -1), true);
      return;
    }
    if (e.key === 'Enter' && screen === 'home' && !e.target.closest('button')) {
      e.preventDefault();
      $('.menu-button.active')?.click();
      return;
    }
    if (screen === 'guest' && e.key === 'Escape') {
      settings();
      return;
    }
    if (screen === 'guest' && (e.code === 'Space' || e.key === 'Enter') && !e.target.closest('button')) {
      e.preventDefault();
      if (e.repeat) return;
      if (typing) stopType();
      else if (bonus) {
        if (archive.visit?.end) visitorLobby();
        else if (archive.visit?.prologue) $('[data-do="visitor-wish"]')?.click();
        else visitorChat();
      } else if (game.phase === 'receipt') after();
      else if (game.echo) intro();
      else chat();
    }
  });
  /* 雨夜来客。番外保存到单独的来客册，永远不覆盖五夜主线。 */
  function cancelVisitor() {
    visitorRequest?.abort();
    visitorRequest = null;
    visitorBusy = false;
  }
  function visitorLobby() {
    cancelVisitor();
    const online = aiState === 'online',
      s = archive.visit;
    let body =
      '<div class="visitor-lobby"><div class="trio" role="img" aria-label="糕点师、投递员和戏曲演员"></div>' +
      '<p class="lead">门还没关，还有人来。</p><p class="readable">每次接待一位散客。听完故事，决定收下或退回记忆。番外单独记账，不影响五夜主线。</p>' +
      (s && !s.end
        ? '<p class="resume-label">' +
          esc(s.name) +
          '还在柜台前等你。</p><div class="foot-row">' +
          pix('visitor-resume', '继续接待', 'talk', 'primary') +
          '</div>'
        : '<form id="visitor-form">' +
          (online
            ? '<label for="old-thing">为本机 AI 留件旧物，或留空随机生成</label><input id="old-thing" maxlength="18" placeholder="例如，褪色的电影票" autocomplete="off">'
            : '<p class="fine">' +
              (aiState === 'waiting'
                ? '本地 AI 正在载入，可以稍等片刻。'
                : '当前有三段离线故事。启动本地 AI 服务后，还能用自己选的旧物生成新故事。') +
              '</p>') +
          '<div class="foot-row"><button type="submit" class="pix primary">' +
          ico('moon') +
          (online ? '生成来客' : '接待散客') +
          '</button></div></form>') +
      '<button class="booklink" data-do="visitor-book">' +
      ico('book') +
      '翻看散客当票 · ' +
      archive.extra.length +
      '</button></div>';
    showModal('visitor-lobby', '雨夜来客', body);
  }
  function visitorWait(title, words) {
    showModal(
      'visitor-wait',
      title,
      '<div class="guide centered"><div class="waiting-art">' +
        relic(5) +
        '</div><p class="lead">' +
        words +
        '</p><p class="fine">本机 AI 正在写这段故事，关闭可取消。</p></div>',
    );
  }
  async function visitorModel(body) {
    const c = (visitorRequest = new AbortController());
    visitorBusy = true;
    const timer = setTimeout(() => c.abort(), 28000);
    try {
      const r = await fetch('/api/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: c.signal,
      });
      if (!r.ok) throw Error('busy');
      const obj = await r.json();
      return visitorRequest === c ? obj : null;
    } catch {
      if (visitorRequest !== c) return null;
      checkAI();
      return { fallback: true };
    } finally {
      clearTimeout(timer);
      if (visitorRequest === c) {
        visitorRequest = null;
        visitorBusy = false;
      }
    }
  }
  async function rollVisitor() {
    if (visitorBusy) return;
    const order = archive.previous < 0 ? Math.floor(Math.random() * 3) : (archive.previous + 1) % 3;
    const v = Visitors[order],
      item = $('#old-thing')?.value.trim() || '';
    let data;
    if (aiState === 'online') {
      visitorWait('雨夜来客', '门外响起一阵脚步声…');
      data = await visitorModel({ seed: order, item });
      if (!data) return;
    }
    const failed = data?.fallback;
    if (!data || failed)
      data = {
        name: v.names[0],
        job: v.job,
        item: v.seeds[0],
        memory: v.memory,
        wish: v.wish,
        detail: v.detail,
        generated: false,
        seed: order,
      };
    const opening = '掌柜的，我想用' + data.memory + '，换一个心愿。能不能' + data.wish + '？';
    archive.previous = order;
    archive.visit = {
      ...data,
      opening,
      log: [
        ['assistant', data.detail],
        ['assistant', opening],
      ],
      end: '',
      post: '',
      line: data.detail,
      prologue: true,
      seen: [],
    };
    save();
    showVisitor(true);
    sound.fx('bell');
    if (failed) toast('模型暂时没有回应，已接待一位离线来客。');
  }
  function showVisitor(enter = false) {
    if (!archive.visit) return visitorLobby();
    closeModal();
    stopType();
    bonus = true;
    switchTo('guest');
    const v = archive.visit;
    stage.innerHTML =
      '<section class="scene visit extra' +
      (enter ? ' arrive' : '') +
      '"><div class="night-bar"><div class="night-info">' +
      ico('star') +
      '<span>雨夜来客</span><i></i><span>' +
      (v.generated ? '本机 AI 番外' : '独立番外') +
      '</span></div></div>' +
      '<div class="person bonus-person"><div class="trio-sprite" role="img" aria-label="' +
      esc(v.name) +
      '" style="--pos:' +
      v.seed * 50 +
      '%"></div></div>' +
      '<button data-do="' +
      (v.end ? 'visitor-book' : v.prologue ? 'visitor-wish' : 'visitor-chat') +
      '" class="hotspot"><div class="glimmer">' +
      relic(5) +
      ico('star') +
      ico('star') +
      ico('star') +
      '</div><div class="item-tag">' +
      ico('star') +
      esc(v.end ? '当票已存' : v.item) +
      '</div></button>' +
      '<article class="dialogue interactive"><div class="speaker"><strong>' +
      esc(v.end ? '天亮以后' : v.name) +
      '</strong><small>' +
      esc(v.end ? (v.end === 'yes' ? '收下记忆' : '退回当物') : v.job) +
      '</small></div>' +
      '<div class="dialogue-content"><p class="dialogue-line" data-do="finish"></p></div>' +
      '<div class="actions">' +
      (v.end
        ? pix('visitor-book', '散客当票', 'book') + pix('visitor', '下一位', 'moon', 'primary')
        : v.prologue
          ? pix('visitor-wish', '听听心愿', 'next', 'primary')
          : pix('visitor-chat', '聊一聊', 'talk') + pix('visitor-trade', '开当票', 'scroll', 'primary')) +
      '</div></article></section>';
    say(v.end ? v.post : v.line, enter);
  }
  function visitorChat() {
    const v = archive.visit,
      base = Visitors[v.seed];
    const questions = [
      '这件东西有什么故事？',
      v.generated ? '那天你印象最深的是什么？' : base.question,
      '你会后悔吗？',
    ];
    const msg = v.log
      .map(
        ([role, line]) =>
          '<article class="bubble ' +
          (role === 'user' ? 'self' : '') +
          '"><span>' +
          esc(role === 'user' ? '我' : v.name) +
          '</span><p>' +
          esc(line) +
          '</p></article>',
      )
      .join('');
    const chips = questions
      .map(
        (q, i) =>
          '<button data-do="visitor-question" data-i="' +
          i +
          '" ' +
          (visitorBusy ? 'disabled' : '') +
          '>' +
          ico(v.seen.includes(i) ? 'check' : 'talk') +
          '<span>' +
          q +
          '</span></button>',
      )
      .join('');
    showModal(
      'visitor-chat',
      '与' + esc(v.name) + '交谈',
      '<div class="chat-rows"><div class="chat-log" aria-live="polite">' +
        msg +
        (visitorBusy ? '<p class="thinking">静静想了一会儿<span>...</span></p>' : '') +
        '</div>' +
        '<div class="prompts">' +
        chips +
        '</div>' +
        (aiState === 'online'
          ? '<form id="visitor-ask"><div><input maxlength="140" id="extra-reply" aria-label="自由提问" autocomplete="off" placeholder="问问这位客人…" ' +
            (visitorBusy ? 'disabled' : '') +
            '><button type="submit" class="pix primary" ' +
            (visitorBusy ? 'disabled' : '') +
            '>发送</button></div></form>'
          : '') +
        '<div class="next-talk"><small>' +
        esc(v.item) +
        ' · ' +
        (v.generated ? '本机 AI' : '番外') +
        '</small>' +
        pix('visitor-trade', '开当票', 'scroll', '', '' + (visitorBusy ? 'disabled' : '')) +
        '</div></div>',
      null,
      'chat-sheet',
    );
    $('.chat-log').scrollTop = $('.chat-log').scrollHeight;
  }
  function visitorPayload(v) {
    const { name, seed, item, memory, wish, detail, log } = v;
    return { name, seed, item, memory, wish, detail, history: log.slice(-5), kind: 'continue' };
  }
  async function visitorAsk(i) {
    const v = archive.visit;
    if (!v || v.end || visitorBusy) return;
    const base = Visitors[v.seed];
    const question =
      i < 0
        ? $('#extra-reply').value.trim()
        : $('[data-do="visitor-question"][data-i="' + i + '"] span').textContent;
    if (!question) return;
    v.log.push(['user', question]);
    if (i >= 0) unique(v.seen, i);
    const fallback =
      i === 0
        ? v.detail
        : v.generated
          ? i === 2
            ? '说不怕是假的。可我还是想' + v.wish + '。'
            : v.detail
          : i === 1
            ? base.reply
            : base.regret;
    let reply = fallback;
    if (((v.generated && i !== 0) || i < 0) && aiState === 'online') {
      const pending = visitorModel(visitorPayload(v));
      visitorChat();
      let r = await pending;
      if (!r) return;
      if (r.reply) reply = r.reply;
    }
    v.line = reply;
    v.log.push(['assistant', reply]);
    if (v.log.length > 80) v.log.splice(1, 2);
    save();
    if (modal === 'visitor-chat') visitorChat();
    if (bonus && !v.end && $('.dialogue-line')) say(v.line, false);
  }
  function visitorTrade() {
    const v = archive.visit;
    if (!v || v.end || visitorBusy) return;
    showModal(
      'visitor-trade',
      '散客当票',
      '<div class="trade"><div class="slip">' +
        relic(5) +
        '<div><h3>' +
        esc(v.name) +
        ' · ' +
        esc(v.item) +
        '</h3><p>' +
        esc(v.memory) +
        '</p></div></div>' +
        '<p class="wish">心愿　' +
        esc(v.wish) +
        '</p><div class="choices">' +
        '<button class="choice" data-do="visitor-sign" data-kind="yes">' +
        ico('bottle') +
        '<span><b>收下记忆</b><small>实现心愿，客人会忘记这段往事。</small></span>' +
        ico('next') +
        '</button>' +
        '<button class="choice" data-do="visitor-sign" data-kind="no">' +
        ico('back') +
        '<span><b>退回当物</b><small>记忆留给客人，心愿由自己去实现。</small></span>' +
        ico('next') +
        '</button></div>' +
        '<p class="fine">选定后立即落印，只记入番外当票。</p><div class="foot-row">' +
        pix('close', '再想想', 'back') +
        '</div></div>',
    );
  }
  async function visitorSign(kind) {
    const v = archive.visit;
    if (!v || v.end || visitorBusy) return;
    const base = Visitors[v.seed];
    let post = v.generated
      ? kind === 'yes'
        ? v.name +
          '的心愿实现了。再路过巷口时，' +
          v.name +
          '盯着橱窗里的' +
          v.item +
          '看了很久，却没认出来。'
        : v.name + '带着' + v.item + '离开。第二天清早，门下多了一封信：“掌柜的，我想试试自己来。”'
      : base[kind];
    let failed = false;
    if (v.generated && aiState === 'online') {
      visitorWait('散客当票', '雨声渐轻，天就快亮了…');
      const r = await visitorModel({ ...visitorPayload(v), end: kind });
      if (!r) return;
      if (r.reply) post = r.reply;
      else failed = true;
    }
    v.end = kind;
    v.post = post;
    archive.extra.unshift({
      name: v.name,
      item: v.item,
      memory: v.memory,
      wish: v.wish,
      post,
      kind,
      generated: v.generated,
    });
    archive.extra.length = Math.min(archive.extra.length, 12);
    save();
    sound.fx('stamp');
    showVisitor(true);
    if (failed) toast('已按当票结果写入离线尾声。');
  }
  function visitorBook() {
    const list = archive.extra
      .map(
        (r, i) =>
          '<article>' +
          relic(5) +
          '<div><h3>' +
          esc(r.name) +
          ' · ' +
          esc(r.item) +
          '　' +
          (r.kind === 'yes' ? '收当' : '退回') +
          '</h3><p>' +
          esc(r.memory) +
          '，换' +
          esc(r.wish) +
          '。</p><p>' +
          esc(r.post) +
          '</p></div></article>',
      )
      .join('');
    showModal(
      'visitor-book',
      '散客当票',
      '<div class="ledger"><p class="fine">' +
        (list ? '仅保留最近十二张番外当票。' : '还没人签过当票。') +
        '</p>' +
        list +
        '<div class="foot-row">' +
        pix(bonus ? 'close' : 'visitor', bonus ? '回到柜台' : '返回来客', 'back') +
        '</div></div>',
      null,
      'wide',
    );
  }

  applyPrefs();
  home();
  checkAI();
  if (document.fonts?.ready) document.fonts.ready.then(() => app.classList.add('fonts-loaded'));
})();
