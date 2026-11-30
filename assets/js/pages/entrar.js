import { initShell, toast } from "../ui.js";
import { auth } from "../supa.js";
import { $, $$, isEmail, params } from "../util.js";

initShell({});
const p = params();
const back = p.get("voltar") === "checkout" ? "/checkout.html" : p.get("voltar") === "admin" ? "/admin.html" : "/conta.html";
let recoveryToken = auth.consumeRecoveryHash();

function show(name) {
  $$("[data-panel]").forEach((f) => { f.hidden = f.dataset.panel !== name; });
  $(".tabs").hidden = !["entrar", "criar"].includes(name);
  $$("[data-tab]").forEach((t) => { const on = t.dataset.tab === name; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
  $(`[data-panel="${name}"] input`)?.focus();
}
const strong = (pw) => pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);

async function guard(form, fn) {
  const err = $("[data-error]", form); const btn = $("button[type=submit]", form);
  err.textContent = ""; btn.disabled = true;
  try { await fn(); } catch (e) { err.textContent = e.message; } finally { btn.disabled = false; }
}

$$("[data-tab]").forEach((t) => {
  t.addEventListener("click", () => show(t.dataset.tab));
  t.addEventListener("keydown", (e) => { if (["ArrowLeft", "ArrowRight"].includes(e.key)) { const o = $$("[data-tab]").find((x) => x !== t); o.focus(); show(o.dataset.tab); } });
});
$("[data-forgot]").addEventListener("click", () => show("esqueci"));
$("[data-back]").addEventListener("click", () => show("entrar"));

$('[data-panel="entrar"]').addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.currentTarget;
  guard(f, async () => {
    if (!isEmail(f.email.value) || !f.password.value) throw new Error("Preencha e-mail e senha.");
    await auth.signIn(f.email.value.trim().toLowerCase(), f.password.value);
    location.href = back;
  });
});

$('[data-panel="criar"]').addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.currentTarget;
  guard(f, async () => {
    if (f.name.value.trim().length < 3) throw new Error("Informe seu nome completo.");
    if (!isEmail(f.email.value)) throw new Error("Informe um e-mail válido.");
    if (!strong(f.password.value)) throw new Error("A senha precisa ter pelo menos 8 caracteres, com letras e números.");
    if (!f.terms.checked) throw new Error("Aceite a política de privacidade para criar a conta.");
    const r = await auth.signUp(f.email.value.trim().toLowerCase(), f.password.value, f.name.value.trim());
    if (r?.access_token) location.href = back;
    else { toast("Conta criada. Confirme seu e-mail pelo link que enviamos."); show("entrar"); }
  });
});

$('[data-panel="esqueci"]').addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.currentTarget;
  guard(f, async () => {
    if (!isEmail(f.email.value)) throw new Error("Informe um e-mail válido.");
    await auth.recover(f.email.value.trim().toLowerCase());
    // mesma mensagem exista ou não a conta (não revela quem é cliente)
    toast("Se houver uma conta com esse e-mail, o link chega em alguns minutos.");
    show("entrar");
  });
});

$('[data-panel="nova-senha"]').addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.currentTarget;
  guard(f, async () => {
    if (!strong(f.password.value)) throw new Error("A senha precisa ter pelo menos 8 caracteres, com letras e números.");
    await auth.updatePassword(f.password.value, recoveryToken);
    recoveryToken = null;
    toast("Senha atualizada. Entre com a nova senha.");
    show("entrar");
  });
});

if (recoveryToken || p.get("modo") === "nova-senha") show(recoveryToken ? "nova-senha" : "entrar");
else if (p.get("modo") === "criar") show("criar");
else if (auth.user()) location.replace(back);
