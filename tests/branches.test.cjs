const assert = require('node:assert/strict'),
  S = require('../js/story.js');
const summary = { runs: 0, blocked: 0, ends: {}, receipts: 0 };
function check(s, cat) {
  assert(s.oil >= 0);
  if (s.phase === 'end') {
    assert.equal(s.records.length, 5);
    const index = S.ending(s),
      e = S.endings[index];
    assert(e);
    summary.runs++;
    summary.ends[e.name] = (summary.ends[e.name] || 0) + 1;
    if (index === 4) assert(cat && s.records.some((r) => r.mode === 2) && s.solved.length === 5);
    if (index === 3) assert(s.solved.length === 5);
    return;
  }
  for (const unlock of [false, true]) {
    const c = structuredClone(s);
    if (unlock) c.solved.push(c.n);
    for (const [m, opt] of S.choices(c, cat).entries()) {
      const t = structuredClone(c);
      const applied = S.commit(t, m, cat);
      if (opt.reason) {
        assert(!applied);
        assert.deepStrictEqual(c, t);
        summary.blocked++;
        continue;
      }
      assert(applied);
      assert(t.phase === 'receipt');
      assert(t.records[t.n].reply);
      assert(t.records[t.n].after);
      assert.equal(t.oil, c.oil + opt.cost);
      assert.equal(S.commit(t, m, cat), false);
      if (t.n < 4) assert(S.guests[t.n].echoes[m]);
      summary.receipts++;
      const save = JSON.parse(JSON.stringify(t));
      S.advance(save);
      check(save, cat);
    }
  }
}
for (const g of S.guests) {
  const p = g.puzzle;
  assert(p.start !== p.answer && p.values[p.answer]);
  assert.equal(g.questions.length, 3);
}
check(S.fresh(), true);
check(S.fresh(), false);
assert.equal(Object.keys(summary.ends).length, 5);
assert.equal(summary.runs, 5062);
console.log(JSON.stringify(summary, null, 2));
