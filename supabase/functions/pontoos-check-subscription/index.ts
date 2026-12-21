// PontoOS — consulta de assinatura e controle do trial de 7 dias.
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
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\\s+/i, "").trim();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!jwt) return json({ error: "Faça login novamente." }, 401);
    if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Configuração segura incompleta." }, 500);
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` } });
    if (!userRes.ok) return json({ error: "Sessão inválida." }, 401);
    const user = await userRes.json();
    if (!user?.id) return json({ error: "Usuário inválido." }, 401);
    const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Prefer: "return=representation" };
    const query = `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=status,plan_amount,next_payment_date,provider_subscription_id,trial_start,trial_end&limit=1`;
    let subRes = await fetch(query, { headers });
    if (!subRes.ok) return json({ error: "Não foi possível consultar a assinatura." }, 502);
    let rows = await subRes.json();
    let sub = Array.isArray(rows) ? rows[0] : null;
    const now = new Date();
    if (!sub) {
      const start = now.toISOString();
      const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const createRes = await fetch(`${supabaseUrl}/rest/v1/pontoos_subscriptions?on_conflict=user_id`, {
        method: "POST",
        headers: { ...headers, Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({ user_id: user.id, provider: "mercadopago", status: "trialing", plan_amount: 59.90, currency: "BRL", trial_start: start, trial_end: end, updated_at: start }),
      });
      if (!createRes.ok) return json({ error: "Não foi possível iniciar seu período de teste." }, 502);
      const created = await createRes.json();
      sub = Array.isArray(created) ? created[0] : null;
      if (!sub) {
        subRes = await fetch(query, { headers });
        rows = await subRes.json();
        sub = Array.isArray(rows) ? rows[0] : null;
      }
    }
    if (!sub) return json({ error: "Não foi possível localizar sua assinatura." }, 502);
    if (sub.status === "trialing" && sub.trial_end && new Date(sub.trial_end).getTime() <= now.getTime()) {
      const expireRes = await fetch(`${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&status=eq.trialing`, {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({ status: "expired", updated_at: now.toISOString() }),
      });
      if (!expireRes.ok) return json({ error: "Não foi possível atualizar o fim do período de teste." }, 502);
      sub.status = "expired";
    }
    const trialEnd = sub.trial_end ? new Date(sub.trial_end) : null;
    const trialDaysRemaining = sub.status === "trialing" && trialEnd
      ? Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / 86400000))
      : 0;
    return json({
      ok: true,
      status: sub.status || "not_found",
      plan_amount: sub.plan_amount ?? 59.90,
      next_payment_date: sub.next_payment_date || null,
      trial_start: sub.trial_start || null,
      trial_end: sub.trial_end || null,
      trial_days_remaining: trialDaysRemaining,
      trial_converted: ["pending", "authorized"].includes(sub.status) && !!sub.trial_start,
    });
  } catch (error) {
    console.error("PontoOS subscription status error", error);
    return json({ error: "Erro ao consultar a assinatura." }, 500);
  }
});