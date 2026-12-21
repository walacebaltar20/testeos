// PontoOS — webhook seguro de assinaturas Mercado Pago
// Secrets necessários: MERCADO_PAGO_ACCESS_TOKEN, MERCADO_PAGO_WEBHOOK_SECRET
// Supabase fornece SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY automaticamente.

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function validSignature(
  signature: string,
  requestId: string,
  dataId: string,
  secret: string,
) {
  const parts = Object.fromEntries(
    signature.split(",").map((part) => {
      const index = part.indexOf("=");
      return index < 0 ? [part.trim(), ""] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    }),
  );
  if (!parts.ts || !parts.v1 || !requestId || !dataId) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual(hash, parts.v1.toLowerCase());
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "Método não permitido." }, 405);

  try {
    const mpToken = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");
    const webhookSecret = Deno.env.get("MERCADO_PAGO_WEBHOOK_SECRET");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!mpToken || !webhookSecret || !supabaseUrl || !serviceKey) {
      console.error("Webhook secrets/configuration missing");
      return reply({ error: "Configuração do webhook incompleta." }, 500);
    }

    const url = new URL(req.url);
    const dataId = url.searchParams.get("data.id") || url.searchParams.get("id") || "";
    const xSignature = req.headers.get("x-signature") || "";
    const xRequestId = req.headers.get("x-request-id") || "";
    if (!await validSignature(xSignature, xRequestId, dataId, webhookSecret)) {
      return reply({ error: "Assinatura do webhook inválida." }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const topic = String(url.searchParams.get("type") || body.type || body.topic || "");
    const resourceId = String(body.data?.id || dataId || "");
    if (!resourceId) return reply({ received: true, ignored: true });

    let preapprovalId = "";
    let authorizedCharge: Record<string, any> | null = null;
    if (topic === "subscription_preapproval" || topic === "preapproval") {
      preapprovalId = resourceId;
    } else if (topic === "subscription_authorized_payment") {
      const chargeRes = await fetch(
        `https://api.mercadopago.com/authorized_payments/${encodeURIComponent(resourceId)}`,
        { headers: { Authorization: `Bearer ${mpToken}` } },
      );
      if (!chargeRes.ok) {
        console.error("Could not retrieve authorized payment", chargeRes.status);
        return reply({ error: "Não foi possível consultar a cobrança." }, 502);
      }
      const charge = await chargeRes.json();
      authorizedCharge = charge;
      preapprovalId = String(charge.preapproval_id || "");
    } else {
      // Outros tópicos, como pagamentos, não alteram diretamente o estado da assinatura.
      return reply({ received: true, ignored: true });
    }

    if (!preapprovalId) return reply({ received: true, ignored: true });

    // Nunca confiar nos dados enviados no corpo do webhook: consultar a API oficial.
    const mpRes = await fetch(
      `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
      { headers: { Authorization: `Bearer ${mpToken}` } },
    );
    if (!mpRes.ok) {
      console.error("Could not retrieve subscription", mpRes.status);
      return reply({ error: "Não foi possível consultar a assinatura." }, 502);
    }
    const subscription = await mpRes.json();
    if (!subscription.id || !subscription.external_reference) {
      return reply({ error: "Assinatura sem referência externa válida." }, 422);
    }

    const status = String(subscription.status || "");
    const allowed = ["pending", "authorized", "paused", "cancelled"];
    if (!allowed.includes(status)) {
      return reply({ received: true, ignored: true, status });
    }

    const update = {
      status,
      next_payment_date: subscription.next_payment_date || null,
      updated_at: new Date().toISOString(),
    };

    const dbRes = await fetch(
      `${supabaseUrl}/rest/v1/pontoos_subscriptions?user_id=eq.${encodeURIComponent(String(subscription.external_reference))}&provider_subscription_id=eq.${encodeURIComponent(String(subscription.id))}`,
      {
        method: "PATCH",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(update),
      },
    );
    if (!dbRes.ok) {
      console.error("Subscription update failed", dbRes.status, await dbRes.text());
      return reply({ error: "Não foi possível atualizar a assinatura no PontoOS." }, 502);
    }

    // Registra cada cobrança autorizada uma única vez para o painel administrativo.
    if (authorizedCharge) {
      const paymentId = String(authorizedCharge.id || resourceId);
      const paymentAmount = Number(authorizedCharge.transaction_amount || authorizedCharge.transaction_details?.total_paid_amount || 0);
      if (paymentId && paymentAmount > 0) {
        const paymentRes = await fetch(`${supabaseUrl}/rest/v1/pontoos_payments?on_conflict=provider_payment_id`, {
          method: "POST",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify({
            provider: "mercadopago",
            provider_payment_id: paymentId,
            provider_subscription_id: String(subscription.id),
            user_id: String(subscription.external_reference),
            amount: paymentAmount,
            currency: String(authorizedCharge.currency_id || "BRL"),
            status: ["processed", "approved"].includes(String(authorizedCharge.status || "").toLowerCase()) ? "approved" : String(authorizedCharge.status || "pending"),
            paid_at: authorizedCharge.date_approved || authorizedCharge.date_created || new Date().toISOString(),
          }),
        });
        if (!paymentRes.ok) {
          console.error("Payment ledger insert failed", paymentRes.status, await paymentRes.text());
          return reply({ error: "Assinatura atualizada, mas não foi possível registrar a cobrança." }, 502);
        }
      }
    }

    return reply({ received: true, updated: true });
  } catch (error) {
    console.error("PontoOS webhook error", error);
    return reply({ error: "Erro interno ao processar notificação." }, 500);
  }
});
