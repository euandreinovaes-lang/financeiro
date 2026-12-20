import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BUCKET = "finance-nightly-backups";
const RETENTION_DAYS = 30;

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ ok: false, error: "Method not allowed" }, { status: 405 });
  }

  const projectUrl = Deno.env.get("SUPABASE_URL");
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeysRaw) {
    try {
      const secretKeys = JSON.parse(secretKeysRaw);
      if (typeof secretKeys.default === "string" && secretKeys.default) serviceKey = secretKeys.default;
    } catch {
      console.error("Could not parse SUPABASE_SECRET_KEYS.");
    }
  }
  const cronSecret = req.headers.get("x-backup-secret");

  if (!projectUrl || !serviceKey) {
    console.error("Backup configuration is missing required server environment variables.");
    return Response.json({ ok: false, error: "Backup service is not configured." }, { status: 500 });
  }
  if (!cronSecret || cronSecret.length < 32) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const headers: Record<string, string> = { apikey: serviceKey };
  if (!serviceKey.startsWith("sb_secret_")) headers.Authorization = `Bearer ${serviceKey}`;

  try {
    const verifyResponse = await fetch(`${projectUrl}/rest/v1/rpc/verify_finance_backup_secret`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ p_secret: cronSecret }),
    });
    if (!verifyResponse.ok) {
      const detail = (await verifyResponse.text()).slice(0, 300);
      throw new Error(`Secret validation RPC failed (HTTP ${verifyResponse.status}): ${detail}`);
    }
    if (await verifyResponse.json() !== true) {
      return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const dataResponse = await fetch(
      `${projectUrl}/rest/v1/user_finance_data?select=user_id,data,updated_at`,
      { headers },
    );
    if (!dataResponse.ok) {
      const detail = (await dataResponse.text()).slice(0, 300);
      throw new Error(`Could not read finance data (HTTP ${dataResponse.status}): ${detail}`);
    }
    const records = await dataResponse.json();
    if (!Array.isArray(records)) throw new Error("Unexpected finance data response.");

    const dateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const part = (type: string) => dateParts.find((item) => item.type === type)?.value ?? "";
    const localDate = `${part("year")}-${part("month")}-${part("day")}`;

    const backup = {
      app: "Meu Financeiro",
      backupType: "nightly-data-snapshot",
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      localDate,
      source: "public.user_finance_data",
      records,
    };

    const objectPath = `daily/${localDate}.json`;
    const uploadResponse = await fetch(
      `${projectUrl}/storage/v1/object/${BUCKET}/${objectPath}`,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "x-upsert": "true",
        },
        body: JSON.stringify(backup),
      },
    );
    if (!uploadResponse.ok) {
      const detail = (await uploadResponse.text()).slice(0, 300);
      throw new Error(`Backup upload failed (HTTP ${uploadResponse.status}): ${detail}`);
    }

    let removed = 0;
    let cleanupWarning: string | null = null;
    try {
      const listResponse = await fetch(`${projectUrl}/storage/v1/object/list/${BUCKET}`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          prefix: "daily/",
          limit: 100,
          offset: 0,
          sortBy: { column: "name", order: "asc" },
        }),
      });
      if (!listResponse.ok) throw new Error(`List failed (HTTP ${listResponse.status}).`);
      const objects = await listResponse.json();
      const cutoff = new Date();
      cutoff.setUTCDate(cutoff.getUTCDate() - RETENTION_DAYS);
      const stalePaths = (Array.isArray(objects) ? objects : [])
        .filter((item: { name?: string }) => {
          const name = item?.name ?? "";
          if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(name)) return false;
          return new Date(`${name.slice(0, 10)}T00:00:00Z`).getTime() < cutoff.getTime();
        })
        .map((item: { name: string }) => `daily/${item.name}`);

      if (stalePaths.length) {
        const deleteResponse = await fetch(`${projectUrl}/storage/v1/object/${BUCKET}`, {
          method: "DELETE",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ prefixes: stalePaths }),
        });
        if (!deleteResponse.ok) throw new Error(`Cleanup failed (HTTP ${deleteResponse.status}).`);
        removed = stalePaths.length;
      }
    } catch (cleanupError) {
      cleanupWarning = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
      console.warn("Backup completed, but retention cleanup failed:", cleanupWarning);
    }

    console.log("Nightly finance backup completed:", { localDate, records: records.length, objectPath, removed });
    return Response.json({ ok: true, localDate, objectPath, records: records.length, retentionDays: RETENTION_DAYS, removed, cleanupWarning });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Nightly finance backup failed:", message);
    return Response.json({ ok: false, error: "Backup failed. Check Edge Function logs.", detail: message.slice(0, 300) }, { status: 500 });
  }
});
