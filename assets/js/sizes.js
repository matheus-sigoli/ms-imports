// Tabelas de medidas (usadas na página de produto e no guia de tamanhos).
import { html } from "./util.js";

export const SHIRT_SIZES = [
  { size: "P", chest: "96–100", length: "70", height: "1,60–1,70" },
  { size: "M", chest: "100–104", length: "72", height: "1,68–1,76" },
  { size: "G", chest: "104–110", length: "74", height: "1,74–1,82" },
  { size: "GG", chest: "110–116", length: "76", height: "1,80–1,88" },
  { size: "XGG", chest: "116–124", length: "78", height: "1,86–1,94" },
];
export const BOOT_SIZES = [
  { br: "37", us: "5", eu: "38", cm: "24,0" }, { br: "38", us: "6", eu: "39", cm: "24,7" },
  { br: "39", us: "7", eu: "40", cm: "25,3" }, { br: "40", us: "7,5", eu: "41", cm: "26,0" },
  { br: "41", us: "8,5", eu: "42", cm: "26,7" }, { br: "42", us: "9,5", eu: "43", cm: "27,3" },
  { br: "43", us: "10", eu: "44", cm: "28,0" }, { br: "44", us: "11", eu: "45", cm: "28,7" },
];

export const shirtTable = () => html`
  <div class="table-wrap"><table class="table">
    <caption class="sr-only">Medidas das camisas em centímetros</caption>
    <thead><tr><th scope="col">Tamanho</th><th scope="col">Tórax (cm)</th><th scope="col">Comprimento (cm)</th><th scope="col">Altura sugerida (m)</th></tr></thead>
    <tbody>${SHIRT_SIZES.map((r) => html`<tr><th scope="row">${r.size}</th><td>${r.chest}</td><td>${r.length}</td><td>${r.height}</td></tr>`)}</tbody>
  </table></div>`;

export const bootTable = () => html`
  <div class="table-wrap"><table class="table">
    <caption class="sr-only">Numeração das chuteiras</caption>
    <thead><tr><th scope="col">BR</th><th scope="col">US</th><th scope="col">EU</th><th scope="col">Pé (cm)</th></tr></thead>
    <tbody>${BOOT_SIZES.map((r) => html`<tr><th scope="row">${r.br}</th><td>${r.us}</td><td>${r.eu}</td><td>${r.cm}</td></tr>`)}</tbody>
  </table></div>`;

export const howToMeasure = (kind) => kind === "chuteira"
  ? html`<p>Fique em pé sobre uma folha, marque o calcanhar e a ponta do dedo mais longo e meça a distância. Se ficar entre dois números, escolha o maior.</p>`
  : html`<p>Meça o tórax na altura das axilas, com a fita reta e sem apertar. Modelos torcedor têm corte regular; se gosta de camisa mais solta, suba um tamanho.</p>`;
