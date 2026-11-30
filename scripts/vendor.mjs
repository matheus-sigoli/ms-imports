// Copia fontes e o player Lottie de node_modules para assets/ (hospedagem própria, sem CDN).
// Uso: npm install && npm run vendor
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const files = [
  ["node_modules/lottie-web/build/player/lottie_light.min.js", "assets/vendor/lottie_light.min.js"],
  ["node_modules/@fontsource/big-shoulders-display/files/big-shoulders-display-latin-800-normal.woff2", "assets/fonts/big-shoulders-display-latin-800-normal.woff2"],
  ["node_modules/@fontsource/big-shoulders-display/files/big-shoulders-display-latin-600-normal.woff2", "assets/fonts/big-shoulders-display-latin-600-normal.woff2"],
  ["node_modules/@fontsource/barlow/files/barlow-latin-400-normal.woff2", "assets/fonts/barlow-latin-400-normal.woff2"],
  ["node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff2", "assets/fonts/barlow-latin-600-normal.woff2"],
];
mkdirSync(`${root}assets/vendor`, { recursive: true });
mkdirSync(`${root}assets/fonts`, { recursive: true });
let ok = 0;
for (const [from, to] of files) {
  if (!existsSync(`${root}${from}`)) { console.error("não encontrado:", from, "— rode npm install antes"); continue; }
  copyFileSync(`${root}${from}`, `${root}${to}`); ok++; console.log("✓", to);
}
process.exit(ok === files.length ? 0 : 1);
