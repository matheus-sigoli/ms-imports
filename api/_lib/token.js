import crypto from "node:crypto";

// Token de acesso ao pedido (sem login). Guardamos só o hash no banco.
export const newToken = () => crypto.randomBytes(24).toString("base64url");
export const hashToken = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
export function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
