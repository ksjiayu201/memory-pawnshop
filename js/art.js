/* 图标以同一套 20 格像素绘制。窗外的雨、街面涟漪和炉火微光均在浏览器里实时渲染。 */
(function (root) {
  'use strict';
  const icons = {
    play: 'M5 2H8V4H11V6H14V8H17V12H14V14H11V16H8V18H5Z',
    book: 'M1 3H8V4H12V3H19V16H13V17H11V18H9V17H7V16H1ZM3 5V14H8V15H9V6H7V5ZM17 5H13V6H11V15H12V14H17Z',
    scroll:
      'M5 1H17V2H19V7H15V17H13V19H3V18H1V13H4V3H5ZM6 3V13H11V16H13V3ZM15 3V5H17V3ZM7 6H12V7H7ZM7 9H11V10H7ZM3 15V17H9V15Z',
    sound:
      'M1 7H5V5H7V3H10V17H7V15H5V13H1ZM12 6H14V8H15V12H14V14H12V12H13V8H12ZM15 3H17V5H18V7H19V13H18V15H17V17H15V15H16V13H17V7H16V5H15Z',
    mute: 'M1 7H5V5H7V3H10V17H7V15H5V13H1ZM12 7H14V8H15V9H16V8H17V7H19V9H18V10H17V11H18V12H19V14H17V13H16V12H15V13H14V14H12V12H13V11H14V10H13V9H12Z',
    expand: 'M2 2H8V4H4V8H2ZM12 2H18V8H16V4H12ZM2 12H4V16H8V18H2ZM16 12H18V18H12V16H16Z',
    shrink: 'M6 2H8V8H2V6H6ZM12 2H14V6H18V8H12ZM2 12H8V18H6V14H2ZM12 12H18V14H14V18H12Z',
    gear: 'M8 1H12V3H14V4H16V3H17V4H18V7H17V8H19V12H17V13H18V16H17V17H14V16H13V17H12V19H8V17H7V16H6V17H3V16H2V13H3V12H1V8H3V7H2V4H3V3H6V4H7V3H8ZM8 6V7H7V8H6V12H7V13H8V14H12V13H13V12H14V8H13V7H12V6Z',
    home: 'M1 9H3V7H5V5H7V3H9V1H11V3H13V5H15V7H17V9H19V11H17V18H12V12H8V18H3V11H1Z',
    close:
      'M3 3H6V5H8V7H10V8H11V7H12V5H14V3H17V6H15V8H13V10H12V11H13V12H15V14H17V17H14V15H12V13H11V12H9V13H8V15H6V17H3V14H5V12H7V11H8V9H7V8H5V6H3Z',
    star: 'M9 0H11V5H13V7H15V9H20V11H15V13H13V15H11V20H9V15H7V13H5V11H0V9H5V7H7V5H9Z',
    moon: 'M8 1H12V3H10V5H9V10H11V12H13V13H18V11H19V15H17V17H14V19H7V18H5V16H3V14H2V7H3V5H5V3H8ZM15 2H17V4H19V6H17V8H15V6H13V4H15Z',
    fire: 'M9 1H11V3H13V6H15V10H16V8H18V15H16V17H14V19H6V18H4V16H2V9H4V7H5V10H7V7H9ZM9 11V13H7V16H9V17H11V16H13V13H11V11Z',
    talk: 'M3 2H17V4H19V14H17V16H9V17H7V18H5V19H3V16H1V4H3ZM4 5H16V13H4ZM5 8H7V10H5ZM9 8H11V10H9ZM13 8H15V10H13Z',
    search:
      'M5 1H12V2H14V4H15V11H14V13H15V14H17V16H19V19H16V17H14V15H12V14H11V15H5V14H3V12H1V5H2V3H5ZM6 4V5H4V11H6V12H11V11H12V5H11V4Z',
    bottle:
      'M6 1H14V4H13V7H15V8H17V10H18V16H16V18H14V19H6V18H4V16H2V10H3V8H5V7H7V4H6ZM9 5V8H7V10H5V12H15V10H13V8H11V5ZM6 13H8V15H6Z',
    back: 'M1 9H3V7H5V5H7V3H9V8H15V9H17V11H19V16H17V14H15V12H9V17H7V15H5V13H3V11H1Z',
    next: 'M3 8H11V3H13V5H15V7H17V9H19V11H17V13H15V15H13V17H11V12H3Z',
    check: 'M1 10H4V12H6V14H8V12H10V10H12V8H14V6H16V4H19V7H17V9H15V11H13V13H11V15H9V17H6V16H5V15H3V13H1Z',
    lock: 'M5 8V4H6V2H8V1H12V2H14V4H15V8H17V18H3V8ZM7 8H13V4H11V3H9V4H7ZM9 11H11V15H9Z',
    cat: 'M2 2H4V3H6V5H8V6H12V5H14V3H16V2H18V15H16V17H13V18H7V17H4V15H2ZM5 9H7V12H5ZM13 9H15V12H13ZM9 13V15H11V13Z',
    restart: 'M3 2H5V5H6V4H8V3H15V4H17V6H19V15H17V17H15V19H6V17H4V14H7V16H14V15H16V7H14V6H9V7H7V8H10V11H2V2Z',
    list: 'M2 3H5V6H2ZM7 3H18V6H7ZM2 9H5V12H2ZM7 9H18V12H7ZM2 15H5V18H2ZM7 15H18V18H7Z',
    key: 'M1 6H3V4H5V3H9V4H11V6H12V8H19V13H17V11H15V13H13V11H12V13H10V15H4V14H2V12H1ZM4 7V11H8V7Z',
  };
  const ico = (name, cl = '') =>
    '<svg class="ico ' +
    cl +
    '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' +
    (icons[name] || icons.star) +
    '"/></svg>';
  const relic = (n, cl = '') =>
    '<i aria-hidden="true" class="relic sprite-' +
    n +
    ' ' +
    cl +
    '" style="--x:' +
    (n % 3) * 50 +
    '%;--y:' +
    Math.floor(n / 3) * 100 +
    '%"></i>';
  function weather(canvas, app) {
    const c = canvas.getContext('2d');
    let w,
      h,
      frame,
      last = 0,
      small = false,
      motes = [],
      drops = [],
      rings = [],
      calm = false;
    function resize() {
      const size = app.getBoundingClientRect();
      w = canvas.width = Math.floor(size.width / 2);
      h = canvas.height = Math.floor(size.height / 2);
      small = size.width < 720 && size.height > size.width;
      drops = Array.from({ length: Math.floor((w * h) / 1070) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: Math.random() * 0.85 + 0.15,
      }));
      motes = Array.from({ length: 28 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: Math.random(),
        p: Math.random() * 6.28,
      }));
      rings = Array.from({ length: 18 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() }));
    }
    function draw(t) {
      frame = 0;
      if (calm || document.hidden) return;
      frame = requestAnimationFrame(draw);
      if (t - last < 31) return;
      let dt = Math.min(42, t - last);
      last = t;
      c.clearRect(0, 0, w, h);
      const type = app.dataset.screen,
        indoor = type === 'guest',
        morning = type === 'dawn';
      let f = Math.max(w / 1672, h / 941),
        bw = 1672 * f,
        bh = 941 * f,
        ox = (w - bw) * (indoor ? 0.5 : small ? 0.71 : 0.5),
        oy = (h - bh) * (indoor ? 0.68 : 0.5);
      if (!morning) {
        c.save();
        if (indoor) {
          c.beginPath();
          [
            [387, 122, 238, 428],
            [1050, 122, 245, 428],
            [674, 195, 325, 273],
          ].forEach(([x, y, b, d]) => c.rect(ox + x * f, oy + y * f, b * f, d * f));
          c.clip();
        }
        for (let d of drops) {
          d.y += (0.09 + d.z * 0.49) * dt;
          d.x -= dt * 0.027 * d.z;
          if (d.y > h + 12 || d.x < 0) {
            d.y = -10;
            d.x = Math.random() * w;
          }
          c.fillStyle = 'rgba(171,216,248,' + (indoor ? 0.29 : 0.24) * d.z + ')';
          let x = Math.round(d.x),
            y = Math.round(d.y),
            l = Math.round(2 + d.z * 7);
          c.fillRect(x, y, 1, l);
          if (!indoor && d.z > 0.7) c.fillRect(x - 1, y + l, 1, 3);
        }
        c.restore();
        if (!indoor)
          for (let a of rings) {
            a.p += dt * 0.0015;
            if (a.p > 1) {
              a.p = 0;
              a.x = Math.random();
              a.y = Math.random();
            }
            let x = Math.floor(a.x * w),
              y = Math.round(oy + bh * (0.846 + a.y * 0.15)),
              r = Math.round(a.p * (6 + 10 * a.y));
            c.fillStyle = 'rgba(170,218,246,' + 0.36 * (1 - a.p) + ')';
            c.fillRect(x - r, y, Math.ceil(r * 0.4), 1);
            c.fillRect(x + Math.floor(r * 0.6), y, Math.ceil(r * 0.4), 1);
            c.fillRect(x - Math.floor(r * 0.6), y + 1, Math.ceil(r * 1.2), 1);
            c.fillRect(x - Math.floor(r * 0.6), y - 1, Math.ceil(r * 1.2), 1);
          }
      }
      for (let a of motes) {
        const x = (indoor || morning ? a.x : 0.47 + a.x * 0.47) * w + 7 * Math.cos(t * 0.0006 + a.p);
        const y = (((a.y * h - t * 0.004 * a.r) % h) + h) % h;
        const b = Math.max(0, Math.sin(t * 0.0018 + a.p));
        c.fillStyle = 'rgba(255,214,132,' + 0.6 * b + ')';
        c.fillRect(Math.round(x), Math.round(y), a.r > 0.72 ? 2 : 1, 1);
      }
      if (!morning) {
        c.globalCompositeOperation = 'lighter';
        const glow = indoor
          ? [
              [104, 424, 227],
              [471, 57, 95],
              [1182, 57, 95],
              [1400, 608, 67],
            ]
          : [
              [1112, 410, 138],
              [1425, 300, 141],
              [965, 562, 156],
              [1231, 395, 96],
            ];
        glow.forEach(([x, y, r], i) => {
          x = ox + x * f;
          y = oy + y * f;
          r *= f;
          let a = c.createRadialGradient(x, y, 0, x, y, r);
          a.addColorStop(
            0,
            'rgba(255,137,39,' +
              (0.1 + 0.046 * Math.sin(t * 0.002 + i) + 0.018 * Math.sin(t * 0.007 + i)) +
              ')',
          );
          a.addColorStop(1, 'rgba(240,94,20,0)');
          c.fillStyle = a;
          c.fillRect(x - r, y - r, r * 2, r * 2);
        });
        c.globalCompositeOperation = 'source-over';
      }
    }
    function start(reduced) {
      calm = reduced;
      cancelAnimationFrame(frame);
      frame = 0;
      c.clearRect(0, 0, w, h);
      if (!calm && !document.hidden) frame = requestAnimationFrame(draw);
    }
    resize();
    new ResizeObserver(resize).observe(app);
    document.addEventListener('visibilitychange', () => start(calm));
    return start;
  }
  root.Art = { ico, relic, weather };
})(globalThis);
