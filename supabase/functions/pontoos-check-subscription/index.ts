// PontoOS — consulta do status de assinatura do usuário autenticado.
const cors = {
  "Access-Control-Allow-Origin": "https://walacebaltar20.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!jwt) return json({ error: "Faça login novamente." }, 401);
    if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Configuração segura incompleta." }, 500);
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` } });
    if (!userRes.ok) return json({ error: "Sessão inválida." }, 401);
    const user = await userRes.json();
    const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
    const subRes = await fetch(`${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=status,plan_amount,next_payment_date,provider_subscription_id&limit=1`, { headers });
    if (!subRes.ok) return json({ error: "Não foi possível consultar a assinatura." }, 502);
    const rows = await subRes.json();
    const sub = Array.isArray(rows) ? rows[0] : null;
    return json({ ok: true, status: sub?.status || "not_found", plan_amount: sub?.plan_amount ?? 49.90, next_payment_date: sub?.next_payment_date || null });
  } catch (error) {
    console.error("PontoOS subscription status error", error);
    return json({ error: "Erro ao consultar a assinatura." }, 500);
  }
});
