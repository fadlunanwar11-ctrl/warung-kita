import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const serverKey = Deno.env.get("MIDTRANS_SERVER_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const production = Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true";
  if (!serverKey || !supabaseUrl || !serviceRoleKey) {
    return json({ error: "Payment service is not configured." }, 500);
  }

  try {
    const { order_id } = await request.json();
    if (typeof order_id !== "string" || !/^[0-9a-f-]{36}$/i.test(order_id)) {
      return json({ error: "Invalid order ID." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id, order_code, total_amount, status, payment_reference, payment_qr_string, payment_qr_url, payment_status, payment_expires_at")
      .eq("id", order_id)
      .maybeSingle();

    if (orderError || !order) return json({ error: "Order not found." }, 404);
    if (order.status === "batal") return json({ error: "This order has been cancelled." }, 409);
    if (order.payment_status === "paid") return json({ error: "This order is already paid." }, 409);

    if (
      order.payment_status === "pending" &&
      order.payment_qr_string &&
      order.payment_expires_at &&
      new Date(order.payment_expires_at).getTime() > Date.now()
    ) {
      return json({
        qr_string: order.payment_qr_string,
        qr_url: order.payment_qr_url,
        expires_at: order.payment_expires_at,
        payment_status: order.payment_status,
      });
    }

    const baseUrl = production
      ? "https://api.midtrans.com"
      : "https://api.sandbox.midtrans.com";
    const authorization = btoa(`${serverKey}:`);

    const gatewayResponse = await fetch(`${baseUrl}/v2/charge`, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Authorization": `Basic ${authorization}`,
      },
      body: JSON.stringify({
        payment_type: "qris",
        transaction_details: {
          order_id: order.order_code,
          gross_amount: Number(order.total_amount),
        },
        qris: { acquirer: "gopay" },
        custom_expiry: { order_time: new Date().toISOString(), expiry_duration: 15, unit: "minute" },
      }),
    });

    const gateway = await gatewayResponse.json();
    const qrUrl = Array.isArray(gateway.actions)
      ? gateway.actions.find((action: { name?: string }) => action.name === "generate-qr-code")?.url
      : null;
    if (!gatewayResponse.ok || typeof gateway.qr_string !== "string" || typeof qrUrl !== "string") {
      console.error("Midtrans charge failed", gateway);
      return json({ error: "QRIS could not be created. Please contact the store." }, 502);
    }

    const expiresAt = gateway.expiry_time
      ? new Date(gateway.expiry_time).toISOString()
      : new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const { error: updateError } = await admin
      .from("orders")
      .update({
        payment_provider: "midtrans",
        payment_reference: gateway.transaction_id ?? order.order_code,
        payment_qr_string: gateway.qr_string,
        payment_qr_url: qrUrl,
        payment_status: "pending",
        payment_expires_at: expiresAt,
      })
      .eq("id", order.id);

    if (updateError) {
      console.error("Could not save payment data", updateError);
      return json({ error: "QRIS was created but could not be saved. Contact the store before paying." }, 500);
    }

    return json({
      qr_string: gateway.qr_string,
      qr_url: qrUrl,
      expires_at: expiresAt,
      payment_status: "pending",
    });
  } catch (error) {
    console.error("Create QRIS error", error);
    return json({ error: "Unexpected payment error." }, 500);
  }
});
