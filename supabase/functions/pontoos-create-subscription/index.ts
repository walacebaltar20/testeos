// PontoOS — cria uma assinatura pendente e devolve o checkout hospedado do Mercado Pago.
// Secret necessário: MERCADO_PAGO_ACCESS_TOKEN. Nunca enviar o Access Token ao navegador.

const cors = {
  "Access-Control-Allow-Origin": "https://walacebaltar20.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const FUNCTION_VERSION = "2026-12-21-auto-cancel-pending-v2";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify({ ...((body && typeof body === "object") ? body : { result: body }), function_version: FUNCTION_VERSION }), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const jwt = (bearerMatch?.[1] || authHeader).trim();
    if (!jwt) return json({ error: "Faça login novamente." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const mpToken = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");
    if (!supabaseUrl || !anonKey || !serviceKey || !mpToken) {
      return json({ error: "Configuração segura incompleta no Supabase." }, 500);
    }

    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` },
    });
    if (!userRes.ok) {
      const authError = await userRes.json().catch(() => ({}));
      const detail = authError.msg || authError.message || authError.error_description || authError.error || "O Supabase recusou o token.";
      console.error("PontoOS auth validation failed", userRes.status, detail);
      return json({ error: `Validação de sessão recusada pelo Supabase (HTTP ${userRes.status}): ${detail}` }, 401);
    }
    const user = await userRes.json();
    if (!user?.id || !user?.email) return json({ error: "Conta sem e-mail válido." }, 400);

    const requestBody = await req.json().catch(() => ({}));
    const returnUrl = requestBody?.return_url === "landing"
      ? "https://walacebaltar20.github.io/testeos/site.html"
      : "https://walacebaltar20.github.io/testeos/";
    const plans = {
      monthly: { amount: 59.90, frequency: 1, reason: "PontoOS — plano mensal" },
      quarterly: { amount: 149.70, frequency: 3, reason: "PontoOS — plano trimestral" },
      annual: { amount: 478.80, frequency: 12, reason: "PontoOS — plano anual" },
    } as const;
    const planId = requestBody?.plan as keyof typeof plans;
    const selectedPlan = plans[planId];
    if (!selectedPlan) return json({ error: "Selecione um plano válido." }, 400);

    const dbHeaders = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    };

    const existingRes = await fetch(
      `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=status,provider_subscription_id,plan_amount,trial_start,trial_end`,
      { headers: dbHeaders },
    );
    if (!existingRes.ok) return json({ error: "Não foi possível consultar a assinatura atual." }, 502);
    const existing = await existingRes.json();
    if (Array.isArray(existing) && existing[0]?.provider_subscription_id &&
        ["trialing", "authorized", "pending", "active"].includes(existing[0].status)) {
      const current = existing[0];
      if (["authorized", "active"].includes(current.status)) {
        return json({
          ok: true,
          status: "authorized",
          message: "Sua assinatura já está autorizada.",
        });
      }
      if (current.status === "pending") {
        // Consulta o estado real no Mercado Pago antes de reutilizar ou cancelar.
        const resumeRes = await fetch(
          `https://api.mercadopago.com/preapproval/${encodeURIComponent(current.provider_subscription_id)}`,
          { headers: { Authorization: `Bearer ${mpToken}` } },
        );
        const resumeData = await resumeRes.json().catch(() => ({}));
        if (!resumeRes.ok) {
          console.error("Mercado Pago pending checkout lookup failed", resumeData);
          return json({ error: "Não foi possível consultar seu checkout pendente. Tente novamente em instantes." }, 502);
        }
        // Se já foi autorizado, nunca cancelar nem criar uma segunda assinatura.
        if (resumeData.status === "authorized") {
          const syncRes = await fetch(
            `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&provider_subscription_id=eq.${encodeURIComponent(String(resumeData.id))}`,
            {
              method: "PATCH",
              headers: { ...dbHeaders, Prefer: "return=minimal" },
              body: JSON.stringify({
                status: "authorized",
                next_payment_date: resumeData.next_payment_date || null,
                updated_at: new Date().toISOString(),
              }),
            },
          );
          if (!syncRes.ok) {
            console.error("Could not sync authorized subscription", syncRes.status, await syncRes.text());
            return json({ error: "O Mercado Pago autorizou sua assinatura, mas não conseguimos sincronizar o PontoOS. Não tente assinar novamente." }, 502);
          }
          return json({ ok: true, status: "authorized", message: "Sua assinatura já está autorizada." });
        }
        if (resumeData.status === "paused") {
          return json({ error: "Sua assinatura está pausada no Mercado Pago. Entre em contato com o suporte antes de tentar novamente." }, 409);
        }
        if (resumeData.status === "pending" && Number(current.plan_amount) === selectedPlan.amount) {
          return json({
            ok: true,
            status: "pending",
            subscription_id: String(resumeData.id),
            init_point: resumeData.init_point,
            message: "Checkout pendente recuperado.",
          });
        }
        if (resumeData.status === "pending" && Number(current.plan_amount) !== selectedPlan.amount) {
          // Ao escolher outro plano, cancela automaticamente o checkout pendente anterior.
          const cancelRes = await fetch(
            `https://api.mercadopago.com/preapproval/${encodeURIComponent(current.provider_subscription_id)}`,
            {
              method: "PUT",
              headers: { Authorization: `Bearer ${mpToken}`, "Content-Type": "application/json" },
              body: JSON.stringify({ status: "cancelled" }),
            },
          );
          const cancelData = await cancelRes.json().catch(() => ({}));
          if (!cancelRes.ok || cancelData.status !== "cancelled") {
            console.error("Mercado Pago pending checkout cancellation failed", cancelRes.status, cancelData);
            return json({ error: "Não foi possível cancelar automaticamente o checkout anterior. Nenhum novo plano foi criado. Tente novamente." }, 502);
          }
          const cancelSaveRes = await fetch(
            `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&provider_subscription_id=eq.${encodeURIComponent(current.provider_subscription_id)}`,
            {
              method: "PATCH",
              headers: { ...dbHeaders, Prefer: "return=minimal" },
              body: JSON.stringify({ status: "cancelled", next_payment_date: null, updated_at: new Date().toISOString() }),
            },
          );
          if (!cancelSaveRes.ok) {
            console.error("Could not sync cancelled pending checkout", cancelSaveRes.status, await cancelSaveRes.text());
            return json({ error: "O checkout anterior foi cancelado no Mercado Pago, mas a sincronização falhou. Atualize a página antes de tentar novamente." }, 502);
          }
        }
        // Se já estiver cancelado/rejeitado/expirado no Mercado Pago, permite novo checkout.
      } else {
        return json({ error: "Sua conta já possui uma assinatura em andamento." }, 409);
      }
    }

    // Em testes de Assinaturas do Mercado Pago, payer_email deve ser o e-mail
    // da conta compradora de teste. Em produção, usa o e-mail real do usuário PontoOS.
    // Remova o secret de teste antes de liberar cobranças reais.
    const testPayerEmail = Deno.env.get("MERCADO_PAGO_TEST_PAYER_EMAIL")?.trim();
    const payerEmail = testPayerEmail || user.email;

    // O checkout hospedado exige uma assinatura pendente, sem card_token_id.
    const mpRes = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpToken}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        reason: selectedPlan.reason,
        external_reference: user.id,
        payer_email: payerEmail,
        status: "pending",
        auto_recurring: {
          frequency: selectedPlan.frequency,
          frequency_type: "months",
          transaction_amount: selectedPlan.amount,
          currency_id: "BRL",
        },
        back_url: returnUrl,
      }),
    });

    const mpData = await mpRes.json().catch(() => ({}));
    if (!mpRes.ok || !mpData.id || !mpData.init_point) {
      console.error("Mercado Pago pending subscription error", mpData);
      return json({
        error: mpData.message || "O Mercado Pago não conseguiu preparar o checkout.",
        cause: mpData.cause?.[0]?.description || undefined,
      }, mpRes.status >= 400 && mpRes.status < 500 ? 400 : 502);
    }

    const saveRes = await fetch(`${supabaseUrl}/rest/v1/pontoos_subscriptions?on_conflict=user_id`, {
      method: "POST",
      headers: { ...dbHeaders, Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        user_id: user.id,
        provider: "mercadopago",
        provider_subscription_id: String(mpData.id),
        status: "pending",
        plan_amount: selectedPlan.amount,
        currency: "BRL",
        trial_start: (Array.isArray(existing) && existing[0]?.trial_start) || null,
        trial_end: (Array.isArray(existing) && existing[0]?.trial_end) || null,
        next_payment_date: mpData.next_payment_date || null,
        updated_at: new Date().toISOString(),
      }),
    });

    if (!saveRes.ok) {
      console.error("Supabase subscription save failed", await saveRes.text());
      return json({
        error: "O checkout foi criado no Mercado Pago, mas não conseguimos registrar a assinatura. Não tente criar outra; contate o suporte.",
      }, 502);
    }

    return json({
      ok: true,
      status: "pending",
      subscription_id: String(mpData.id),
      init_point: mpData.init_point,
      message: "Checkout oficial do Mercado Pago preparado.",
    });
  } catch (error) {
    console.error("PontoOS subscription function error", error);
    return json({ error: "Erro inesperado ao preparar o checkout." }, 500);
  }
});
