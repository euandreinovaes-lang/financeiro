import { withSupabase } from "npm:@supabase/server@^1";

const API_BASE = "https://capitalagora.com.br/api/ativo/";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req) => {
    if (req.method !== "POST") return json({ ok: false, error: "Método não permitido." }, 405);
    try {
      const body = await req.json();
      const raw = Array.isArray(body?.tickers) ? body.tickers : [];
      const tickers = [...new Set(raw.map((v: unknown) => String(v || "").trim().toUpperCase()))];
      if (!tickers.length || tickers.length > 30 || tickers.some((t) => !/^[A-Z0-9]{4,12}$/.test(t))) {
        return json({ ok: false, error: "Informe de 1 a 30 códigos de ativos válidos." }, 400);
      }

      const results = [];
      for (const ticker of tickers) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        try {
          const response = await fetch(API_BASE + encodeURIComponent(ticker), {
            headers: { Accept: "application/json" },
            signal: controller.signal
          });
          if (!response.ok) {
            results.push({ ticker, ok: false, error: response.status === 404 ? "Ativo não encontrado na fonte." : "Fonte respondeu HTTP " + response.status + "." });
            continue;
          }
          const data = await response.json();
          const price = Number(data?.preco);
          const date = String(data?.data || "");
          const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date + "T00:00:00Z"));
          if (String(data?.ticker || "").toUpperCase() !== ticker || !Number.isFinite(price) || price <= 0 || !validDate || date > new Date().toISOString().slice(0, 10)) {
            results.push({ ticker, ok: false, error: "A fonte não retornou preço, código ou data válidos." });
            continue;
          }
          const rawDy = data?.indicadores?.dy_12m ?? data?.indicadores?.dy12m ?? null;
          let dy12m = null;
          if (rawDy !== null && rawDy !== undefined && rawDy !== "") {
            const parsedDy = Number(rawDy);
            if (Number.isFinite(parsedDy) && parsedDy >= 0 && parsedDy <= 500) {
              dy12m = parsedDy > 1 ? parsedDy / 100 : parsedDy;
            }
          }
          results.push({ ticker, ok: true, price, date, dy12m, dyDate: date, source: "Capital Agora — B3 COTAHIST / indicadores de mercado" });
        } catch (error) {
          results.push({ ticker, ok: false, error: error instanceof Error && error.name === "AbortError" ? "Tempo limite ao consultar a fonte." : "Falha ao consultar a fonte." });
        } finally {
          clearTimeout(timeout);
        }
      }
      return json({ ok: true, results, sourceUrl: "https://capitalagora.com.br/api", primarySource: "B3 COTAHIST" });
    } catch (error) {
      console.error("Erro na consulta de cotações de FIIs:", error);
      return json({ ok: false, error: "Não foi possível processar a consulta de cotações." }, 400);
    }
  })
};