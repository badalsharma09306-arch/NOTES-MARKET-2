import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import {
  createRazorpayOrder,
  isRazorpayConfigured,
} from "@/lib/payments/razorpay";

const bodySchema = z.object({
  noteId: z.string().uuid(),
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

    const json = await request.json();
    const { noteId } = bodySchema.parse(json);

    const admin = createAdminClient();
    const { data: note, error: noteErr } = await admin
      .from("notes")
      .select("*")
      .eq("id", noteId)
      .single();

    if (noteErr || !note || !note.is_published) {
      return NextResponse.json(
        { error: "Note not found or not available for purchase." },
        { status: 404 }
      );
    }

    if (note.is_free || Number(note.price) <= 0) {
      return NextResponse.json(
        { error: "This note is free and does not require payment." },
        { status: 400 }
      );
    }

    if (note.uploader_id === user.id) {
      return NextResponse.json(
        { error: "You cannot purchase your own uploaded note." },
        { status: 400 }
      );
    }

    // Prevent duplicate completed purchases
    const { data: existingPaid } = await admin
      .from("purchases")
      .select("id")
      .eq("buyer_id", user.id)
      .eq("note_id", noteId)
      .eq("status", "PAID")
      .maybeSingle();

    if (existingPaid) {
      return NextResponse.json(
        { error: "You already own this note." },
        { status: 409 }
      );
    }

    if (!isRazorpayConfigured()) {
      return NextResponse.json({
        configured: false,
        demoAvailable: true,
        amount: Number(note.price),
        noteTitle: note.title,
      });
    }

    const amount = Number(note.price);
    const platformFee = Number((amount * 0.1).toFixed(2));
    const sellerEarning = Number((amount - platformFee).toFixed(2));

    // Create purchase record first
    const { data: purchase, error: purchaseErr } = await admin
      .from("purchases")
      .insert({
        buyer_id: user.id,
        note_id: note.id,
        seller_id: note.uploader_id,
        amount,
        status: "CREATED",
      })
      .select("id")
      .single();

    if (purchaseErr || !purchase) {
      return NextResponse.json(
        { error: "Failed to initialize purchase record." },
        { status: 500 }
      );
    }

    const rzpOrder = await createRazorpayOrder({
      amountInRupees: amount,
      receipt: `nm_${purchase.id.slice(0, 24)}`,
      notes: {
        purchase_id: purchase.id,
        note_id: note.id,
        buyer_id: user.id,
      },
    });

    await admin.from("transactions").insert({
      purchase_id: purchase.id,
      buyer_id: user.id,
      seller_id: note.uploader_id,
      note_id: note.id,
      amount,
      platform_fee: platformFee,
      seller_earning: sellerEarning,
      currency: "INR",
      gateway: "razorpay",
      gateway_order_id: rzpOrder.id,
      status: "PENDING",
    });

    return NextResponse.json({
      configured: true,
      purchaseId: purchase.id,
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      noteTitle: note.title,
    });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Order creation failed." },
      { status: 500 }
    );
  }
}
