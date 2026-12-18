import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

async function sha512(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-512", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const signatureSecretKey = Deno.env.get("MIDTRANS_SIGNATURE_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!signatureSecretKey || !supabaseUrl || !serviceRoleKey) {
    return json({ error: "Webhook is not configured." }, 500);
  }

  try {
    const notification = await request.json();
    const { order_id, status_code, gross_amount, signature_key, transaction_status, fraud_status } = notification;

    if (
      typeof order_id !== "string" ||
      typeof status_code !== "string" ||
      typeof gross_amount !== "string" ||
      typeof signature_key !== "string"
    ) return json({ error: "Invalid notification." }, 400);

    const expected = await sha512(order_id + status_code + gross_amount + signatureSecretKey);
    if (expected !== signature_key) return json({ error: "Invalid signature." }, 401);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: order, error: lookupError } = await admin
      .from("orders")
      .select("id, total_amount, status, payment_status")
      .eq("order_code", order_id)
      .maybeSingle();

    if (lookupError || !order) return json({ error: "Order not found." }, 404);
    if (Number(gross_amount) !== Number(order.total_amount)) {
      return json({ error: "Payment amount mismatch." }, 400);
    }

    let paymentStatus = "pending";
    let orderStatus = order.status;
    let paidAt: string | null = null;

    if (transaction_status === "settlement" ||
      (transaction_status === "capture" && fraud_status === "accept")) {
      paymentStatus = "paid";
      if (order.status === "menunggu_bayar") orderStatus = "dibayar";
      paidAt = new Date().toISOString();
    } else if (["expire"].includes(transaction_status)) {
      paymentStatus = "expired";
    } else if (["cancel", "deny"].includes(transaction_status)) {
      paymentStatus = "failed";
    }

    const update: Record<string, unknown> = { payment_status: paymentStatus };
    if (paymentStatus === "paid") {
      update.status = orderStatus;
      update.paid_at = paidAt;
    }

    const { error: updateError } = await admin
      .from("orders")
      .update(update)
      .eq("id", order.id);

    if (updateError) {
      console.error("Webhook update failed", updateError);
      return json({ error: "Could not update order." }, 500);
    }

    return json({ received: true });
  } catch (error) {
    console.error("Midtrans webhook error", error);
    return json({ error: "Invalid webhook payload." }, 400);
  }
});
