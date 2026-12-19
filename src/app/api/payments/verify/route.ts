import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { verifyRazorpayPaymentSignature } from "@/lib/payments/razorpay";

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      verifySchema.parse(body);

    const isValid = verifyRazorpayPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid payment signature. Verification failed." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: tx } = await admin
      .from("transactions")
      .select("*")
      .eq("gateway_order_id", razorpay_order_id)
      .eq("buyer_id", user.id)
      .single();

    if (!tx) {
      return NextResponse.json(
        { error: "Transaction record not found." },
        { status: 404 }
      );
    }

    if (tx.status === "CAPTURED") {
      return NextResponse.json({ success: true, alreadyCaptured: true });
    }

    await admin
      .from("transactions")
      .update({
        gateway_payment_id: razorpay_payment_id,
        gateway_signature: razorpay_signature,
        status: "CAPTURED",
      })
      .eq("id", tx.id);

    await admin
      .from("purchases")
      .update({ status: "PAID" })
      .eq("id", tx.purchase_id);

    // Update seller total_earnings
    const { data: sellerProfile } = await admin
      .from("profiles")
      .select("total_earnings")
      .eq("id", tx.seller_id)
      .single();

    if (sellerProfile) {
      const updated =
        Number(sellerProfile.total_earnings || 0) + Number(tx.seller_earning || 0);
      await admin
        .from("profiles")
        .update({ total_earnings: updated })
        .eq("id", tx.seller_id);
    }

    await admin.from("notifications").insert([
      {
        user_id: tx.buyer_id,
        title: "Purchase Successful",
        message: "Your payment was verified. The PDF is now in My Library.",
        type: "success",
        link: `/notes/${tx.note_id}`,
      },
      {
        user_id: tx.seller_id,
        title: "New Sale!",
        message: `You earned ₹${tx.seller_earning} from a note sale.`,
        type: "success",
        link: "/earnings",
      },
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Payment verification error:", err);
    return NextResponse.json(
      { error: "Payment verification failed." },
      { status: 500 }
    );
  }
}
