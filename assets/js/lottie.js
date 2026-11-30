// Player Lottie hospedado no próprio site (assets/vendor/lottie_light.min.js, copiado por `npm run vendor`).
// Se o arquivo não existir ou o usuário preferir menos movimento, usa um fallback em CSS.
let loading = null;
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function loadPlayer() {
  if (window.lottie) return Promise.resolve(window.lottie);
  loading ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "/assets/vendor/lottie_light.min.js";
    s.async = true;
    s.onload = () => resolve(window.lottie || null);
    s.onerror = () => resolve(null);
    document.head.append(s);
  });
  return loading;
}

const cache = new Map();
async function data(name) {
  if (!cache.has(name)) cache.set(name, fetch(`/assets/lottie/${name}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return cache.get(name);
}

/** Toca uma animação dentro de `el`. Retorna uma função para destruir. */
export async function play(el, name, { loop = false, fallback = "" } = {}) {
  if (!el) return () => {};
  if (reduce()) { el.innerHTML = fallback; return () => {}; }
  const [player, json] = await Promise.all([loadPlayer(), data(name)]);
  if (!player || !json || !el.isConnected) { el.innerHTML = fallback; return () => {}; }
  el.innerHTML = "";
  const anim = player.loadAnimation({ container: el, renderer: "svg", loop, autoplay: true, animationData: json });
  return () => anim.destroy();
}
