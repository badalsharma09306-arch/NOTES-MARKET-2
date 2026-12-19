import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isRazorpayConfigured } from "@/lib/payments/razorpay";

const bodySchema = z.object({
  noteId: z.string().uuid(),
  method: z.enum(["UPI", "CARD", "NETBANKING"]).default("UPI"),
});

export async function POST(request: Request) {
  try {
    if (isRazorpayConfigured()) {
      return NextResponse.json(
        { error: "Demo checkout is disabled when live Razorpay is configured." },
        { status: 403 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { noteId, method } = bodySchema.parse(await request.json());

    const admin = createAdminClient();
    const { data: note, error: noteErr } = await admin
      .from("notes")
      .select("*")
      .eq("id", noteId)
      .single();

    if (noteErr || !note || !note.is_published) {
      return NextResponse.json(
        { error: "Note not found or not published." },
        { status: 404 }
      );
    }

    if (note.is_free || Number(note.price) <= 0) {
      return NextResponse.json(
        { error: "This note is free." },
        { status: 400 }
      );
    }

    if (note.uploader_id === user.id) {
      return NextResponse.json(
        { error: "You cannot purchase your own note." },
        { status: 400 }
      );
    }

    const { data: existingPaid } = await admin
      .from("purchases")
      .select("id")
      .eq("buyer_id", user.id)
      .eq("note_id", noteId)
      .eq("status", "PAID")
      .maybeSingle();

    if (existingPaid) {
      return NextResponse.json({ success: true, alreadyOwned: true });
    }

    const amount = Number(note.price);
    const platformFee = Number((amount * 0.1).toFixed(2));
    const sellerEarning = Number((amount - platformFee).toFixed(2));
    const demoOrderId = `demo_order_${Date.now()}`;
    const demoPaymentId = `demo_pay_${Math.random().toString(36).slice(2, 10)}`;

    const { data: purchase, error: purchaseErr } = await admin
      .from("purchases")
      .insert({
        buyer_id: user.id,
        note_id: note.id,
        seller_id: note.uploader_id,
        amount,
        status: "PAID",
      })
      .select("id")
      .single();

    if (purchaseErr || !purchase) {
      return NextResponse.json(
        { error: purchaseErr?.message || "Failed to create purchase record." },
        { status: 500 }
      );
    }

    await admin.from("transactions").insert({
      purchase_id: purchase.id,
      buyer_id: user.id,
      seller_id: note.uploader_id,
      note_id: note.id,
      amount,
      platform_fee: platformFee,
      seller_earning: sellerEarning,
      currency: "INR",
      gateway: "demo",
      gateway_order_id: demoOrderId,
      gateway_payment_id: demoPaymentId,
      status: "CAPTURED",
      metadata: { mode: "demo_checkout", method },
    });

    const { data: sellerProfile } = await admin
      .from("profiles")
      .select("total_earnings")
      .eq("id", note.uploader_id)
      .single();

    if (sellerProfile) {
      const updated =
        Number(sellerProfile.total_earnings || 0) + sellerEarning;
      await admin
        .from("profiles")
        .update({ total_earnings: updated })
        .eq("id", note.uploader_id);
    }

    await admin.from("notifications").insert([
      {
        user_id: user.id,
        title: "Payment Successful",
        message: `You unlocked "${note.title}" for ₹${amount}.`,
        type: "success",
        link: `/notes/${note.id}`,
      },
      {
        user_id: note.uploader_id,
        title: "New Note Sale!",
        message: `You earned ₹${sellerEarning} from "${note.title}".`,
        type: "success",
        link: "/earnings",
      },
    ]);

    return NextResponse.json({
      success: true,
      paymentId: demoPaymentId,
      amount,
    });
  } catch (err) {
    console.error("Demo payment error:", err);
    return NextResponse.json(
      { error: "Demo payment failed." },
      { status: 500 }
    );
  }
}
