// Lê e salva os clientes e a configuração do Pix.
import { loja, autorizado, ESTADO_INICIAL } from "../../lib/regras.mjs";

export default async (req) => {
  if (!autorizado(req)) return new Response("Senha incorreta", { status: 401 });
  const s = loja();
  if (req.method === "GET") {
    const estado = await s.get("estado", { type: "json" });
    return Response.json(estado || ESTADO_INICIAL);
  }
  if (req.method === "PUT") {
    const corpo = await req.json().catch(() => null);
    if (!corpo || !Array.isArray(corpo.clientes) || typeof corpo.config !== "object") return new Response("Dados inválidos", { status: 400 });
    await s.setJSON("estado", corpo);
    return Response.json({ ok: true });
  }
  return new Response("Método não permitido", { status: 405 });
};

export const config = { path: "/api/dados" };
