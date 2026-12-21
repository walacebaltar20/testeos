// PontoOS — dados do painel administrativo. Acesso restrito por app_metadata.pontoos_admin.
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
    if (!jwt || !supabaseUrl || !anonKey || !serviceKey) return json({ error: "Sessão ou configuração inválida." }, 401);
    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` } });
    if (!authRes.ok) return json({ error: "Faça login novamente." }, 401);
    const adminUser = await authRes.json();
    if (String(adminUser?.email || "").trim().toLowerCase() !== "baltarimportsbr@gmail.com" && adminUser?.app_metadata?.pontoos_admin !== true) return json({ error: "Acesso restrito ao administrador." }, 403);

    const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
    const [subsRes, paymentsRes] = await Promise.all([
      fetch(`${supabaseUrl}/rest/v1/pontoos_subscriptions?select=user_id,status,plan_amount,trial_start,trial_end,next_payment_date,provider_subscription_id,created_at,updated_at&limit=10000`, { headers }),
      fetch(`${supabaseUrl}/rest/v1/pontoos_payments?select=provider_payment_id,user_id,amount,currency,status,paid_at,provider_subscription_id&limit=10000`, { headers }),
    ]);
    if (!subsRes.ok) return json({ error: "Não foi possível consultar as assinaturas." }, 502);
    if (!paymentsRes.ok) return json({ error: "Tabela de cobranças ainda não está configurada. Execute o SQL do painel administrativo." }, 502);
    const [subscriptions, payments] = await Promise.all([subsRes.json(), paymentsRes.json()]);

    const users = [];
    for (let page = 1; page <= 100; page++) {
      const usersRes = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=${page}&per_page=1000`, { headers });
      if (!usersRes.ok) return json({ error: "Não foi possível consultar os usuários cadastrados." }, 502);
      const payload = await usersRes.json();
      const batch = Array.isArray(payload.users) ? payload.users : [];
      users.push(...batch);
      if (batch.length < 1000) break;
    }
    const subByUser = new Map(subscriptions.map((sub: any) => [sub.user_id, sub]));
    const mappedUsers = users.map((u: any) => {
      const sub: any = subByUser.get(u.id);
      return {
        id: u.id,
        email: u.email || "",
        company: u.user_metadata?.razao_social || u.user_metadata?.company_name || u.user_metadata?.workshop_name || u.user_metadata?.company || u.user_metadata?.full_name || "",
        created_at: u.created_at || null,
        last_sign_in_at: u.last_sign_in_at || null,
        status: sub?.status || "registered",
        plan_amount: sub?.plan_amount ?? null,
        trial_start: sub?.trial_start || null,
        trial_end: sub?.trial_end || null,
        next_payment_date: sub?.next_payment_date || null,
        trial_converted: !!sub?.trial_start && sub?.status === "authorized",
      };
    }).sort((a: any, b: any) => String(b.created_at || "").localeCompare(String(a.created_at || "")));

    const approvedPayments = payments.filter((p: any) => p.status === "approved");
    const revenue = approvedPayments.reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);
    const authorized = subscriptions.filter((s: any) => s.status === "authorized");
    const trialStarted = subscriptions.filter((s: any) => !!s.trial_start);
    return json({
      ok: true,
      generated_at: new Date().toISOString(),
      stats: {
        total_users: users.length,
        active_subscriptions: authorized.length,
        active_trials: subscriptions.filter((s: any) => s.status === "trialing").length,
        trials_started: trialStarted.length,
        trials_converted: trialStarted.filter((s: any) => s.status === "authorized").length,
        total_revenue: Number(revenue.toFixed(2)),
        approved_payments: approvedPayments.length,
        contracted_value: Number(authorized.reduce((sum: number, s: any) => sum + Number(s.plan_amount || 0), 0).toFixed(2)),
      },
      users: mappedUsers,
      payments: approvedPayments.sort((a: any, b: any) => String(b.paid_at || "").localeCompare(String(a.paid_at || ""))).slice(0, 500),
    });
  } catch (error) {
    console.error("PontoOS admin dashboard error", error);
    return json({ error: "Erro interno ao carregar o painel administrativo." }, 500);
  }
});