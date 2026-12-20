import { withSupabase } from "npm:@supabase/server@^1";

const BASE = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados";
const SERIES = 12;

function brazilToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function isoToBR(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}
function nextChunkEnd(start: string, finalDate: string): string {
  const date = new Date(start + "T00:00:00Z");
  date.setUTCFullYear(date.getUTCFullYear() + 9);
  date.setUTCDate(date.getUTCDate() - 1);
  const end = date.toISOString().slice(0, 10);
  return end < finalDate ? end : finalDate;
}
function nextDay(iso: string): string {
  const date = new Date(iso + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
function previousDay(iso: string): string {
  const date = new Date(iso + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
async function fetchJson(url: string): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "MeuFinanceiro/1.0 (consulta de dados publicos)" },
      signal: controller.signal,
    });
    if (!response.ok) {
      const body = (await response.text()).slice(0, 300);
      throw new Error(`Banco Central HTTP ${response.status} em ${url}. ${body}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}
function addRows(rows: any[], rates: Record<string, number>, today: string): string[] {
  if (!Array.isArray(rows)) throw new Error("Formato inesperado recebido do Banco Central.");
  const added: string[] = [];
  for (const item of rows) {
    const [day, month, year] = String(item.data || "").split("/");
    const date = `${year}-${month}-${day}`;
    const value = Number(String(item.valor || "").replace(",", "."));
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today &&
        Number.isFinite(value) && value >= 0 && value < 1) {
      rates[date] = value;
      added.push(date);
    }
  }
  return added;
}
async function fetchMissingRange(startDate: string, endDate: string, rates: Record<string, number>, today: string): Promise<number> {
  if (!startDate || !endDate || startDate > endDate) return 0;
  let start = startDate;
  let added = 0;
  while (start <= endDate) {
    const end = nextChunkEnd(start, endDate);
    const url = new URL(BASE);
    url.searchParams.set("formato", "json");
    url.searchParams.set("dataInicial", isoToBR(start));
    url.searchParams.set("dataFinal", isoToBR(end));
    const rows = await fetchJson(url.toString());
    added += addRows(rows, rates, today).length;
    start = nextDay(end);
  }
  return added;
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    try {
      if (req.method !== "POST") {
        return Response.json({ ok: false, error: "Método não permitido." }, { status: 405 });
      }

      const { data: users, error: userError } = await ctx.supabase
        .from("user_finance_data").select("user_id,data").limit(2);
      if (userError) throw userError;
      if (!users || users.length !== 1) {
        throw new Error("Não foi possível identificar um único registro financeiro.");
      }

      const row = users[0];
      const oldCdi = row.data?.cdi && typeof row.data.cdi === "object" ? row.data.cdi : {};
      const rates: Record<string, number> = {
        ...(oldCdi.rates && typeof oldCdi.rates === "object" ? oldCdi.rates : {}),
      };
      const investments = Array.isArray(row.data?.investments) ? row.data.investments : [];
      const dates = investments.map((item: any) => String(item?.date || ""))
        .filter((date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
      const today = brazilToday();
      const firstDate = dates[0] && dates[0] <= today ? dates[0] : "";

      // Atualiza as observações mais recentes para descobrir a última data publicada.
      // O histórico já salvo é mantido; só buscamos trechos anteriores ausentes ou novos.
      const latestRows = await fetchJson(BASE + "/ultimos/10?formato=json");
      const latestAdded = addRows(latestRows, rates, today);
      const latestAvailableDate = latestAdded.length ? latestAdded.sort().at(-1)! :
        Object.keys(rates).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today).sort().at(-1) || "";

      let rateDates = Object.keys(rates)
        .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today).sort();
      let earliestSavedDate = rateDates[0] || "";
      let latestSavedDate = rateDates.at(-1) || "";
      let historicalAdded = 0;

      // Recupera somente o trecho inicial caso o histórico salvo comece depois do primeiro aporte.
      if (firstDate && earliestSavedDate && firstDate < earliestSavedDate) {
        historicalAdded += await fetchMissingRange(firstDate, previousDay(earliestSavedDate), rates, today);
      } else if (firstDate && !earliestSavedDate && latestAvailableDate) {
        historicalAdded += await fetchMissingRange(firstDate, latestAvailableDate, rates, today);
      }

      // Busca apenas as taxas posteriores à última data já armazenada.
      rateDates = Object.keys(rates)
        .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today).sort();
      latestSavedDate = rateDates.at(-1) || "";
      if (latestSavedDate && latestAvailableDate && latestSavedDate < latestAvailableDate) {
        historicalAdded += await fetchMissingRange(nextDay(latestSavedDate), latestAvailableDate, rates, today);
      }

      rateDates = Object.keys(rates)
        .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today).sort();
      if (!rateDates.length) throw new Error("O Banco Central não retornou observações válidas do CDI.");

      const lastDate = rateDates[rateDates.length - 1];
      const payload = {
        series: SERIES, unit: "% a.d.", periodicity: "diaria",
        source: "Banco Central do Brasil — SGS série 12",
        updatedAt: new Date().toISOString(), lastDate, lastRate: rates[lastDate],
        requestedFrom: firstDate || rateDates[0], requestedTo: today, rates,
      };
      const { error: saveError } = await ctx.supabase.rpc("atualizar_cdi_usuario", {
        p_user_id: row.user_id, p_cdi: payload,
      });
      if (saveError) throw saveError;

      return Response.json({
        ok: true, serie: SERIES, observacoesRecebidas: latestAdded.length + historicalAdded,
        ultimaData: payload.lastDate, ultimaTaxa: payload.lastRate,
        atualizadoEm: payload.updatedAt, historicoCompleto: !firstDate || rateDates[0] <= firstDate,
      });
    } catch (error) {
      console.error("Erro na atualização CDI:", error);
      return Response.json({ ok: false, error: String(error) }, { status: 500 });
    }
  }),
};