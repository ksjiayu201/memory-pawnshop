/* 当物面板里的可动表盘、计数窗、方位针、磁带轮和月相。 */
(function (root) {
  const circle = (x, y, r, color, stroke = 'none', w = 0) =>
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '" fill="' +
    color +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    w +
    '"/>';
  const rot = (deg, part) => '<g transform="rotate(' + deg + ')">' + part + '</g>';
  function marks(n, r, a, b, col, cardinal) {
    return Array.from({ length: n }, (_, i) =>
      rot(
        (i * 360) / n,
        '<path d="M0 -' +
          r +
          'v' +
          (i % (n / 4) === 0 ? a : b) +
          '" stroke="' +
          col +
          '" stroke-width="' +
          (i % (n / 4) === 0 ? cardinal : 5) +
          '"/>',
      ),
    ).join('');
  }
  function clock(p) {
    let min = p * 15 + 360;
    return (
      '<g transform="translate(262 311)">' +
      circle(0, 0, 109, '#f9deb2', '#55311c', 4) +
      circle(0, 0, 99, '#ffefce') +
      marks(12, 100, 23, 13, '#3f2923', 10) +
      rot(min / 2, '<path d="M-6 13H6V-48L0-66L-6-48Z" fill="#44283a" stroke="#24132a" stroke-width="3"/>') +
      rot(min * 6, '<path d="M-4 11H4V-76L0-92L-4-76Z" fill="#a74225" stroke="#66251b" stroke-width="3"/>') +
      circle(0, 0, 13, '#c78231', '#502716', 6) +
      circle(-3, -3, 5, '#fff2aa') +
      '</g>'
    );
  }
  function compass(p) {
    return (
      '<g transform="translate(251 296)">' +
      circle(0, 0, 128, '#12435a', '#4b2a18', 4) +
      circle(0, 0, 110, '#145366', '#deae61', 2) +
      marks(32, 118, 21, 9, '#ffdb84', 10) +
      rot(45, '<path d="M0 -85L11 -12L85 0L11 12L0 85L-11 12L-85 0L-11 -12Z" fill="#76c1b6"/>') +
      rot(
        p * 45,
        '<path d="M0 111L-21 0H21Z" fill="#f8dc95" stroke="#4f261e" stroke-width="4"/><path d="M0 -114L-21 0H21Z" fill="#f94a27" stroke="#682210" stroke-width="4"/><path d="M0 -104L-15 -8L0 0Z" fill="#ff8c58"/>',
      ) +
      circle(0, 0, 20, '#dd9950', '#432011', 6) +
      circle(-4, -6, 8, '#ffdf78') +
      '</g>'
    );
  }
  function film(p) {
    let x = 11 + p;
    return (
      '<g><rect x="224" y="157" width="103" height="53" fill="#131d2d" stroke="#f8cd90" stroke-width="4"/><text x="275" y="204" fill="#ffdf8a" text-anchor="middle" font-family="Pawn" font-size="49">' +
      x +
      '</text></g>' +
      '<g transform="translate(268 323)">' +
      rot(p * 31, marks(12, 91, 19, 11, '#e0c795', 6)) +
      circle(0, 0, Math.max(12, 58 - Math.abs(p - 6) * 8), '#99ecd9', '#ffe9af', 2).replace(
        '<circle',
        '<circle opacity="0.32"',
      ) +
      '</g>'
    );
  }
  function tape(p) {
    const hub = (x, y) =>
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ')">' +
      circle(0, 0, 30, '#130f22', '#fccfa5', 6) +
      rot(27 * p, marks(8, 25, 12, 10, '#ffebb3', 7)) +
      circle(0, 0, 7, '#ed9855') +
      '</g>';
    let band = Array.from(
      { length: 16 },
      (_, i) =>
        '<rect x="' +
        (i * 11 - 84) +
        '" y="' +
        (-6 - (i % 4) * 3) +
        '" width="5" height="' +
        (12 + (i % 4) * 6) +
        '" fill="#ffec9a"/>',
    ).join('');
    return (
      hub(201, 273) +
      hub(354, 238) +
      '<g transform="translate(257 185) rotate(-11)"><rect x="-99" y="-22" width="198" height="44" fill="#492239"/>' +
      band +
      '<rect x="' +
      (p * 21 - 86) +
      '" y="-27" width="7" height="54" fill="#ff6d42"/></g>'
    );
  }
  function moon(p) {
    let part = '';
    for (let y = -54; y <= 54; y += 3) {
      const w = Math.round(Math.sqrt(54 * 54 - y * y)),
        x = Math.cos((p * Math.PI) / 4) * w;
      const left = p <= 4 ? x : -w,
        right = p <= 4 ? w : -x;
      part +=
        '<rect x="' +
        left +
        '" y="' +
        y +
        '" width="' +
        Math.max(0, right - left) +
        '" height="3.2" fill="#ffedb5"/>';
    }
    return '<g transform="translate(311 313)">' + circle(0, 0, 59, '#14283c', '#93e8eb', 4) + part + '</g>';
  }
  root.Instruments = (n, pos) =>
    '<svg aria-hidden="true" viewBox="0 0 512 512" class="dials">' +
    [clock, film, compass, tape, moon][n](pos) +
    '</svg>';
})(globalThis);
