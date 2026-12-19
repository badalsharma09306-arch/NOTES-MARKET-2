import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const eventType = event?.event;
    const paymentEntity = event?.payload?.payment?.entity;

    if (!paymentEntity?.order_id) {
      return NextResponse.json({ received: true });
    }

    const admin = createAdminClient();
    const { data: tx } = await admin
      .from("transactions")
      .select("*")
      .eq("gateway_order_id", paymentEntity.order_id)
      .maybeSingle();

    if (!tx) {
      return NextResponse.json({ received: true });
    }

    if (eventType === "payment.captured" && tx.status !== "CAPTURED") {
      await admin
        .from("transactions")
        .update({
          gateway_payment_id: paymentEntity.id,
          status: "CAPTURED",
        })
        .eq("id", tx.id);

      await admin
        .from("purchases")
        .update({ status: "PAID" })
        .eq("id", tx.purchase_id);
    } else if (eventType === "payment.failed" && tx.status === "PENDING") {
      await admin
        .from("transactions")
        .update({ status: "FAILED" })
        .eq("id", tx.id);

      await admin
        .from("purchases")
        .update({ status: "FAILED" })
        .eq("id", tx.purchase_id);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
