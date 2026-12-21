// PontoOS — gerenciamento seguro da assinatura Mercado Pago.
// Secrets: MERCADO_PAGO_ACCESS_TOKEN. O token nunca é enviado ao navegador.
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
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = (authHeader.match(/^Bearer\s+(.+)$/i)?.[1] || "").trim();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const mpToken = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");
    if (!jwt) return json({ error: "Faça login novamente." }, 401);
    if (!supabaseUrl || !anonKey || !serviceKey || !mpToken) return json({ error: "Configuração segura incompleta." }, 500);

    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` },
    });
    if (!userRes.ok) return json({ error: "Sessão inválida. Entre novamente." }, 401);
    const user = await userRes.json();
    if (!user?.id) return json({ error: "Usuário inválido." }, 401);

    const dbHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" };
    const currentRes = await fetch(
      `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=provider_subscription_id,status`,
      { headers: dbHeaders },
    );
    if (!currentRes.ok) return json({ error: "Não foi possível consultar sua assinatura." }, 502);
    const rows = await currentRes.json();
    const current = Array.isArray(rows) ? rows[0] : null;
    if (!current?.provider_subscription_id) return json({ error: "Não encontramos uma assinatura vinculada à sua conta." }, 404);
    if (current.status === "cancelled") return json({ ok: true, status: "cancelled", message: "Sua assinatura já está cancelada." });
    if (!["authorized", "paused"].includes(current.status)) return json({ error: "Só é possível cancelar uma assinatura autorizada ou pausada." }, 409);

    const mpRes = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(current.provider_subscription_id)}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "cancelled" }),
    });
    const mpData = await mpRes.json().catch(() => ({}));
    if (!mpRes.ok || mpData.status !== "cancelled") {
      console.error("Mercado Pago cancellation failed", mpRes.status, mpData);
      return json({ error: "O Mercado Pago não confirmou o cancelamento. Tente novamente mais tarde." }, 502);
    }

    const saveRes = await fetch(
      `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&provider_subscription_id=eq.${encodeURIComponent(current.provider_subscription_id)}`,
      {
        method: "PATCH",
        headers: { ...dbHeaders, Prefer: "return=minimal" },
        body: JSON.stringify({ status: "cancelled", next_payment_date: null, updated_at: new Date().toISOString() }),
      },
    );
    if (!saveRes.ok) {
      console.error("Supabase cancellation sync failed", saveRes.status, await saveRes.text());
      return json({ error: "O Mercado Pago cancelou a assinatura, mas a sincronização do PontoOS falhou. Atualize a página antes de qualquer nova ação." }, 502);
    }
    return json({ ok: true, status: "cancelled", message: "Assinatura cancelada com confirmação do Mercado Pago." });
  } catch (error) {
    console.error("PontoOS manage subscription error", error);
    return json({ error: "Erro inesperado ao gerenciar a assinatura." }, 500);
  }
});
