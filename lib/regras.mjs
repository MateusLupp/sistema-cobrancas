// Regras compartilhadas pelas funções: estado inicial, chave do mês e situação de cada cliente.
import { getStore } from "@netlify/blobs";
import webpush from "web-push";

export const MSG_PADRAO = "Oi, {nome}! Tudo bem?\n\nPassando pra lembrar da mensalidade do site (hospedagem e manutenção) de {mes}: {valor}, com vencimento em {vencimento}.\n\nChave Pix: {pix}\n{recebedor}\n\nQualquer coisa é só me chamar. Obrigado!";

const cli = (id, nome) => ({ id, nome, telefone: "", dia: null, valor: 40, site: "", pagos: {}, cobrados: {}, criadoEm: "2026-12-11" });
export const ESTADO_INICIAL = {
  clientes: [cli("andressa-castro", "Andressa Castro"), cli("verbo", "Verbo"), cli("yara-freitas", "Yara Freitas"), cli("fernanda-oliveira", "Fernanda Oliveira")],
  config: { pix: "contato@alvocriativo.com", nome: "Alvo Criativo", mensagem: MSG_PADRAO }
};

export const loja = () => getStore("cobranca");

export function autorizado(req) {
  const senha = Netlify.env.get("APP_SENHA");
  return !!senha && req.headers.get("x-senha") === senha;
}

// Data de hoje no horário de Brasília
export function hojeBR() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-").map(Number);
  return { y: p[0], m: p[1] - 1, d: p[2] };
}

export function situacao(c, h) {
  const k = `${h.y}-${String(h.m + 1).padStart(2, "0")}`;
  if (c.pagos && c.pagos[k]) return { k: "pago", dias: 0 };
  if (!c.dia) return { k: "sem", dias: 0 };
  const ultimo = new Date(Date.UTC(h.y, h.m + 1, 0)).getUTCDate();
  const venc = Math.min(Number(c.dia), ultimo);
  const dias = venc - h.d;
  if (dias === 0) return { k: "hoje", dias };
  if (dias < 0) return { k: "atrasado", dias };
  return { k: "aberto", dias };
}

// Chaves VAPID: criadas sozinhas na primeira vez e guardadas no Netlify Blobs
export async function vapid() {
  const s = loja();
  let v = await s.get("vapid", { type: "json" });
  if (!v) { v = webpush.generateVAPIDKeys(); await s.setJSON("vapid", v); }
  webpush.setVapidDetails("mailto:contato@alvocriativo.com", v.publicKey, v.privateKey);
  return v;
}

export async function enviarParaTodos(payload) {
  await vapid();
  const s = loja();
  const lista = await s.list({ prefix: "inscricao/" });
  let enviados = 0;
  for (const b of lista.blobs) {
    const sub = await s.get(b.key, { type: "json" });
    if (!sub) continue;
    try { await webpush.sendNotification(sub, JSON.stringify(payload)); enviados++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await s.delete(b.key); }
  }
  return enviados;
}
