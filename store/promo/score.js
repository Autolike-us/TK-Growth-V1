// One timeline for picture and sound. 126 BPM: one bar is 1.905 s.
(function () {
  const node = typeof require !== 'undefined';
  const U = node ? require('./engine/util') : globalThis.U, MU = node ? require('./engine/music') : globalThis.MUSIC;
  const { m, makeClock, placeBar, makeChords } = MU;
  const FPS = 30, FORMAT = '16:9', [W, H] = U.formatSize(FORMAT), SAFE = U.safeArea(W, H), STYLE = 'flat', WIDE = true;
  const clock = makeClock({ bpm: 126, offset: 0 }), { T, BEAT } = clock, DURATION = T(20) + 1.6;
  const S = { hook: [0, T(2)], logo: [T(2), T(4)], choose: [T(4), T(6)], list: [T(6), T(8)], approve: [T(8), T(10)], groups: [T(10), T(12)], replies: [T(12), T(14)], posts: [T(14), T(16)], safe: [T(16), T(18)], end: [T(18), DURATION] };
  const rows = [], prog = [['F', 'C'], ['Dm', 'Bb']];
  for (let b = 0; b < 18; b++) rows.push([b, 0, 4, ['F', 'C', 'Dm', 'Bb'][b % 4]]);
  rows.push([18, 0, 4, 'F'], [19, 0, 4, 'F'], [20, 0, 4, 'F']);
  const { chords, chordAt } = makeChords(clock, { F: { notes: ['A3', 'C4', 'F4'], bass: 'F2' }, C: { notes: ['G3', 'C4', 'E4'], bass: 'C2' }, Dm: { notes: ['A3', 'D4', 'F4'], bass: 'D2' }, Bb: { notes: ['Bb3', 'D4', 'F4'], bass: 'Bb1' } }, rows);
  const ev = {
    words: [T(0, 0), T(0, 1), T(0, 2), T(0, 3)], byHand: T(1, 0),
    startClick: T(5, 2),
    rows: [T(6, 1), T(6, 2), T(6, 3)],
    untick: T(8, 2), go: T(9, 0), again: T(9, 2),
    all: T(11, 2), ticks: [T(10, 3), T(11, 0), T(11, 1)],
    ok: T(13, 1),
    posts: [0, 0.5, 1, 1.5, 2].map((x) => T(14, 1 + x)),
    safe: [T(16, 1), T(16, 2), T(16, 3)],
    end: T(18),
  };
  const HOOK = { 0: [['C5', 0, 2], ['A4', 2, 1], ['C5', 3, 1], ['F5', 4, 2], ['E5', 6, 1], ['D5', 7, 1]], 1: [['C5', 0, 3], ['G4', 3, 1], ['C5', 4, 2], ['E5', 6, 2]], 2: [['D5', 0, 2], ['A4', 2, 1], ['D5', 3, 1], ['F5', 4, 2], ['E5', 6, 1], ['D5', 7, 1]], 3: [['D5', 0, 3], ['C5', 3, 1], ['Bb4', 4, 2], ['C5', 6, 1]] };
  // The tune plays on the title, the feature bars and the end; the "how it works" bars leave room for the clicks.
  const tune = [2, 3, 10, 11, 12, 13, 14, 15].flatMap((b) => placeBar(clock, HOOK[b % 4], b)).concat([['F5', 0], ['A5', 1], ['C6', 2]].map(([n, b]) => ({ t: T(18, b), dur: 1, midi: m(n) })));
  const markers = { title: { t: T(2), sync: 'av' }, choose: T(4), start: T(5, 2), list: { t: T(6), sync: 'av' }, rows: T(6, 3), approve: { t: T(8), sync: 'av' }, untick: T(8, 2), again: T(9, 2), groups: { t: T(10), sync: 'av' }, ticks: T(11, 2.5), replies: { t: T(12), sync: 'av' }, posts: { t: T(14), sync: 'av' }, safe: T(16, 3), end: { t: T(18), sync: 'av' } };
  const SCORE = { FPS, FORMAT, W, H, SAFE, WIDE, STYLE, DURATION, clock, T, BEAT, S, m, chords, chordAt, ev, tune, markers };
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
