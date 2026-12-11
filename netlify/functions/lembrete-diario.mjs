// Roda todo dia às 8h (horário de Brasília) e avisa no celular quem vence hoje, nos próximos 2 dias ou está atrasado.
import { loja, hojeBR, situacao, enviarParaTodos, ESTADO_INICIAL } from "../../lib/regras.mjs";

export default async () => {
  const estado = (await loja().get("estado", { type: "json" })) || ESTADO_INICIAL;
  const h = hojeBR();
  const hoje = [], atrasados = [], embreve = [];
  for (const c of estado.clientes) {
    const s = situacao(c, h);
    if (s.k === "hoje") hoje.push(c.nome);
    else if (s.k === "atrasado") atrasados.push(c.nome);
    else if (s.k === "aberto" && s.dias <= 2) embreve.push(`${c.nome} (em ${s.dias} ${s.dias === 1 ? "dia" : "dias"})`);
  }
  if (!hoje.length && !atrasados.length && !embreve.length) return new Response("Nada para avisar");
  const partes = [];
  if (hoje.length) partes.push("Vence hoje: " + hoje.join(", "));
  if (atrasados.length) partes.push("Atrasados: " + atrasados.join(", "));
  if (embreve.length) partes.push("Em breve: " + embreve.join(", "));
  const titulo = hoje.length ? `Dia de cobrar ${hoje.length} ${hoje.length === 1 ? "cliente" : "clientes"}` : atrasados.length ? "Tem mensalidade atrasada" : "Mensalidades vencendo";
  const n = await enviarParaTodos({ title: titulo, body: partes.join("\n"), url: "/#cobrancas" });
  return new Response(`Enviado para ${n} aparelho(s)`);
};

// 11h UTC = 8h em Brasília
export const config = { schedule: "0 11 * * *" };
