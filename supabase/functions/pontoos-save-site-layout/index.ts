const corsHeaders = {
  "Access-Control-Allow-Origin": "https://walacebaltar20.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "Faça login como administrador." });
  const verify = await fetch(url + "/auth/v1/user", {
    headers: { apikey: anon, Authorization: auth }
  });
  if (!verify.ok) return json(401, { error: "Sessão inválida. Entre novamente no PontoOS." });
  const user = await verify.json();
  if (String(user.email || "").toLowerCase() !== "baltarimportsbr@gmail.com") {
    return json(403, { error: "Somente a conta administradora pode publicar alterações." });
  }
  let body: { layout?: unknown };
  try { body = await req.json(); } catch { return json(400, { error: "Conteúdo inválido." }); }
  if (!body.layout || typeof body.layout !== "object" || Array.isArray(body.layout)) {
    return json(400, { error: "Layout inválido." });
  }
  const write = await fetch(url + "/rest/v1/pontoos_site_layout?on_conflict=id", {
    method: "POST",
    headers: {
      apikey: service,
      Authorization: "Bearer " + service,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify({ id: "landing", layout: body.layout, updated_at: new Date().toISOString() })
  });
  if (!write.ok) return json(502, { error: "Não foi possível publicar o layout." });
  return json(200, { ok: true });
});
