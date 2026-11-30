// Gera as animações Lottie da loja (assets/lottie/*.json). Uso: node scripts/build-lottie.mjs
import { writeFileSync } from "node:fs";
const hex = (h, a = 1) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, a].map((n) => +n.toFixed(4));
const st = (k) => ({ a: 0, k });
const kf = (frames) => ({ a: 1, k: frames.map(([t, s, ease], i) => (i === frames.length - 1 ? { t, s } : { t, s, o: { x: [ease?.[0] ?? 0.33], y: [ease?.[1] ?? 0] }, i: { x: [ease?.[2] ?? 0.67], y: [ease?.[3] ?? 1] } })) });
const tr = () => ({ ty: "tr", p: st([0, 0]), a: st([0, 0]), s: st([100, 100]), r: st(0), o: st(100) });
const layer = (ind, nm, shapes, ks, op) => ({ ddd: 0, ind, ty: 4, nm, sr: 1, ks: { o: st(100), r: st(0), p: st([60, 60, 0]), a: st([0, 0, 0]), s: st([100, 100, 100]), ...ks }, ao: 0, shapes, ip: 0, op, st: 0, bm: 0 });
const comp = (nm, op, layers) => ({ v: "5.12.2", fr: 30, ip: 0, op, w: 120, h: 120, nm, ddd: 0, assets: [], layers });

const YELLOW = "#ffd21f", GREEN = "#1fa24a", NAVY = "#0b1640", CHALK = "#eef5ee";
const FALL = [0.55, 0, 1, 0.45], RISE = [0, 0.55, 0.45, 1];

// 1) Bola quicando (loop de 30 frames)
const ball = comp("ms-ball-loader", 30, [
  layer(1, "bola", [
    { ty: "gr", nm: "gomo", it: [{ ty: "sr", sy: 2, d: 1, pt: st(5), p: st([0, 0]), r: st(0), or: st(8), os: st(0), ix: 1 }, { ty: "fl", c: st(hex(NAVY)), o: st(100), r: 1 }, tr()] },
    { ty: "gr", nm: "gomos laterais", it: [
      ...[0, 72, 144, 216, 288].map((deg) => { const r = (deg - 90) * Math.PI / 180; return { ty: "el", d: 1, p: st([+(Math.cos(r) * 17).toFixed(2), +(Math.sin(r) * 17).toFixed(2)]), s: st([9, 9]) }; }),
      { ty: "fl", c: st(hex(NAVY)), o: st(100), r: 1 }, tr()] },
    { ty: "gr", nm: "corpo", it: [{ ty: "el", d: 1, p: st([0, 0]), s: st([40, 40]) }, { ty: "st", c: st(hex(NAVY)), o: st(100), w: st(2), lc: 2, lj: 2 }, { ty: "fl", c: st(hex(CHALK)), o: st(100), r: 1 }, tr()] },
  ], {
    p: kf([[0, [60, 28, 0], FALL], [14, [60, 78, 0], RISE], [30, [60, 28, 0]]]),
    s: kf([[0, [100, 100, 100]], [12, [100, 100, 100]], [14, [116, 84, 100]], [17, [100, 100, 100]], [30, [100, 100, 100]]]),
    r: kf([[0, [0]], [30, [180]]]),
  }, 30),
  layer(2, "sombra", [{ ty: "gr", it: [{ ty: "el", d: 1, p: st([0, 0]), s: st([40, 8]) }, { ty: "fl", c: st(hex(YELLOW)), o: st(100), r: 1 }, tr()] }], {
    p: st([60, 102, 0]),
    s: kf([[0, [55, 55, 100], FALL], [14, [100, 100, 100], RISE], [30, [55, 55, 100]]]),
    o: kf([[0, [25], FALL], [14, [55], RISE], [30, [25]]]),
  }, 30),
]);

// 2) Adicionado ao carrinho: círculo amarelo + check azul + anel verde (45 frames, sem loop)
const POP = [0.34, 1.56, 0.64, 1];
const added = comp("ms-added-to-cart", 45, [
  layer(1, "check", [{ ty: "gr", it: [
    { ty: "sh", d: 1, ks: st({ c: false, v: [[-18, 1], [-6, 13], [19, -12]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] }) },
    { ty: "st", c: st(hex(NAVY)), o: st(100), w: st(9), lc: 2, lj: 2, ml: 4 },
    { ty: "tm", s: st(0), e: kf([[0, [0]], [10, [0], [0.22, 0, 0.36, 1]], [24, [100]]]), o: st(0), m: 1 },
    tr()] }], {}, 45),
  layer(2, "disco", [{ ty: "gr", it: [{ ty: "el", d: 1, p: st([0, 0]), s: st([76, 76]) }, { ty: "fl", c: st(hex(YELLOW)), o: st(100), r: 1 }, tr()] }], {
    s: kf([[0, [0, 0, 100], POP], [14, [100, 100, 100]], [45, [100, 100, 100]]]),
  }, 45),
  layer(3, "anel", [{ ty: "gr", it: [{ ty: "el", d: 1, p: st([0, 0]), s: st([76, 76]) }, { ty: "st", c: st(hex(GREEN)), o: st(100), w: st(4), lc: 2, lj: 2 }, tr()] }], {
    s: kf([[6, [100, 100, 100], [0.22, 0, 0.36, 1]], [30, [148, 148, 100]]]),
    o: kf([[0, [0]], [6, [100], [0.4, 0, 1, 1]], [30, [0]]]),
  }, 45),
]);

writeFileSync(new URL("../assets/lottie/ball-loader.json", import.meta.url), JSON.stringify(ball));
writeFileSync(new URL("../assets/lottie/added-to-cart.json", import.meta.url), JSON.stringify(added));
console.log("lottie ok");
