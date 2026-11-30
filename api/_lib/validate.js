// Validação estrita de entrada (lista branca de campos, tamanhos e formatos).
import { HttpError } from "./http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (s) => typeof s === "string" && UUID.test(s);
const str = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "");
const UFS = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
export const METHODS = ["mercadopago", "infinitepay", "whatsapp"];

export function validateItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) throw new HttpError(400, "Carrinho inválido.");
  const merged = new Map();
  for (const it of items) {
    if (!it || !isUuid(it.variant_id) || !Number.isInteger(it.qty) || it.qty < 1 || it.qty > 10) throw new HttpError(400, "Item do carrinho inválido.");
    merged.set(it.variant_id, Math.min(10, (merged.get(it.variant_id) || 0) + it.qty));
  }
  const list = [...merged].map(([variant_id, qty]) => ({ variant_id, qty }));
  if (list.reduce((n, i) => n + i.qty, 0) > 10) throw new HttpError(400, "Cada pedido aceita até 10 unidades. Para compras maiores, fale com a gente no WhatsApp.");
  return list;
}

export function validateCoupon(code) {
  if (code == null || code === "") return null;
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{3,24}$/.test(code)) throw new HttpError(400, "Cupom inválido.");
  return code.toUpperCase();
}

export function validateCheckout(body) {
  if (!body || typeof body !== "object") throw new HttpError(400, "Dados inválidos.");
  if (body.website) throw new HttpError(400, "Não foi possível processar."); // honeypot preenchido = bot

  const c = body.customer || {}, a = body.address || {};
  const customer = { name: str(c.name, 120), email: str(c.email, 254).toLowerCase(), phone: str(c.phone, 40).replace(/\D/g, "").slice(0, 13) };
  const address = {
    cep: str(a.cep, 20).replace(/\D/g, "").slice(0, 8), street: str(a.street, 160), number: str(a.number, 10), complement: str(a.complement, 80),
    neighborhood: str(a.neighborhood, 80), city: str(a.city, 80), state: str(a.state, 2).toUpperCase(),
  };
  const errors = {};
  if (customer.name.split(/\s+/).length < 2) errors.name = "Informe nome e sobrenome.";
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(customer.email)) errors.email = "E-mail inválido.";
  if (!/^\d{10,11}$/.test(customer.phone)) errors.phone = "Celular inválido.";
  if (!/^\d{8}$/.test(address.cep)) errors.cep = "CEP inválido.";
  for (const k of ["street", "number", "neighborhood", "city"]) if (!address[k]) errors[k] = "Campo obrigatório.";
  if (!UFS.has(address.state)) errors.state = "UF inválida.";
  if (!METHODS.includes(body.method)) errors.method = "Forma de pagamento inválida.";
  if (Object.keys(errors).length) throw new HttpError(422, "Confira os dados do formulário.", { fields: errors });

  return { items: validateItems(body.items), customer, address, coupon: validateCoupon(body.coupon), method: body.method };
}
