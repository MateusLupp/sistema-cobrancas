// GET: chave pública para o celular se inscrever. POST: salva a inscrição deste aparelho.
// POST com ?teste=1: manda uma notificação de teste.
import { loja, autorizado, vapid, enviarParaTodos } from "../../lib/regras.mjs";

export default async (req) => {
  if (!autorizado(req)) return new Response("Senha incorreta", { status: 401 });
  if (req.method === "GET") {
    const v = await vapid();
    return Response.json({ publicKey: v.publicKey });
  }
  if (req.method === "POST") {
    const url = new URL(req.url);
    if (url.searchParams.get("teste")) {
      const n = await enviarParaTodos({ title: "Teste de notificação", body: "Tudo certo! Você vai receber os avisos de cobrança aqui.", url: "/#painel" });
      return Response.json({ enviados: n });
    }
    const sub = await req.json().catch(() => null);
    if (!sub || !sub.endpoint) return new Response("Inscrição inválida", { status: 400 });
    const id = Buffer.from(sub.endpoint).toString("base64url").slice(-60);
    await loja().setJSON("inscricao/" + id, sub);
    return Response.json({ ok: true });
  }
  return new Response("Método não permitido", { status: 405 });
};

export const config = { path: "/api/notificacoes" };
