// PontoOS — criação segura de assinatura Mercado Pago
// Deploy como Edge Function: pontoos-create-subscription
// Requer secrets: MERCADO_PAGO_ACCESS_TOKEN
// SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY são fornecidos pelo Supabase.

const cors = {
  "Access-Control-Allow-Origin": "https://walacebaltar20.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) return json({ error: "Faça login novamente." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const mpToken = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");
    if (!supabaseUrl || !anonKey || !serviceKey || !mpToken) {
      return json({ error: "Configuração segura incompleta no Supabase." }, 500);
    }

    // Confirma a identidade usando o JWT da sessão do usuário.
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` },
    });
    if (!userRes.ok) return json({ error: "Sessão inválida. Entre novamente." }, 401);
    const user = await userRes.json();
    if (!user?.id || !user?.email) return json({ error: "Conta sem e-mail válido." }, 400);

    const input = await req.json().catch(() => ({}));
    const cardTokenId = String(input.card_token_id || "").trim();
    if (!cardTokenId || cardTokenId.length > 500) {
      return json({ error: "Não foi possível validar o cartão. Confira os dados e tente novamente." }, 400);
    }

    const dbHeaders = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    };

    // Evita criar uma segunda assinatura para uma conta que já tenha uma ativa/em teste.
    const existingRes = await fetch(
      `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=status,provider_subscription_id`,
      { headers: dbHeaders },
    );
    if (!existingRes.ok) return json({ error: "Não foi possível consultar a assinatura atual." }, 502);
    const existing = await existingRes.json();
    if (Array.isArray(existing) && existing[0]?.provider_subscription_id &&
        ["trialing", "authorized", "pending", "active"].includes(existing[0].status)) {
      return json({ error: "Sua conta já possui uma assinatura em andamento." }, 409);
    }

    // Cria assinatura diretamente autorizada com cartão tokenizado pelo MercadoPago.js.
    // O token do cartão é de uso único e deve incluir validação de CVV.
    const mpRes = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpToken}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        reason: "PontoOS — assinatura mensal",
        external_reference: user.id,
        payer_email: user.email,
        card_token_id: cardTokenId,
        status: "authorized",
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: 49.90,
          currency_id: "BRL",
          free_trial: { frequency: 7, frequency_type: "days" },
        },
        back_url: "https://walacebaltar20.github.io/testeos/",
      }),
    });

    const mpData = await mpRes.json().catch(() => ({}));
    if (!mpRes.ok || !mpData.id) {
      console.error("Mercado Pago subscription error", mpData);
      return json({
        error: mpData.message || "O Mercado Pago não aprovou a criação da assinatura. Confira o cartão e tente novamente.",
        cause: mpData.cause?.[0]?.description || undefined,
      }, mpRes.status >= 400 && mpRes.status < 500 ? 400 : 502);
    }

    const trialEnd = mpData.auto_recurring?.free_trial
      ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      : null;

    const saveRes = await fetch(`${supabaseUrl}/rest/v1/pontoos_subscriptions?on_conflict=user_id`, {
      method: "POST",
      headers: { ...dbHeaders, Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        user_id: user.id,
        provider: "mercadopago",
        provider_subscription_id: String(mpData.id),
        status: mpData.status || "authorized",
        plan_amount: 49.90,
        currency: "BRL",
        trial_start: new Date().toISOString(),
        trial_end: trialEnd,
        next_payment_date: mpData.next_payment_date || null,
        updated_at: new Date().toISOString(),
      }),
    });

    if (!saveRes.ok) {
      console.error("Supabase subscription save failed", await saveRes.text());
      // A assinatura foi criada no provedor; não ocultar esse fato nem tentar recriá-la automaticamente.
      return json({ error: "A assinatura foi criada no Mercado Pago, mas não conseguimos registrar o status. Entre em contato com o suporte antes de tentar novamente.", provider_subscription_id: String(mpData.id) }, 502);
    }

    return json({
      ok: true,
      status: mpData.status,
      subscription_id: String(mpData.id),
      message: "Cartão tokenizado e assinatura criada. Acompanhe a confirmação no PontoOS.",
    });
  } catch (error) {
    console.error("PontoOS subscription function error", error);
    return json({ error: "Erro inesperado ao processar a assinatura." }, 500);
  }
});
