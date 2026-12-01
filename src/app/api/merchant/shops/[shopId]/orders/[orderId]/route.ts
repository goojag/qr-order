import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopOwner } from "@/lib/auth";
import type { OrderStatus } from "@prisma/client";

const VALID_STATUSES: OrderStatus[] = [
  "PENDING",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLED",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shopId: string; orderId: string }> }
) {
  const { shopId, orderId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const order = await prisma.activeOrder.findFirst({
    where: { id: orderId, shopId },
    include: { items: true },
  });
  if (!order) {
    return NextResponse.json({ error: "ไม่พบออเดอร์" }, { status: 404 });
  }

  const body = await request.json();

  // Action 1: Call customer queue (Takeaway)
  if (body.action === "CALL_QUEUE") {
    const updated = await prisma.activeOrder.update({
      where: { id: orderId },
      data: {
        status: order.status === "PENDING" || order.status === "PREPARING" ? "READY" : order.status,
        calledAt: new Date(),
      },
      include: { items: true },
    });
    return NextResponse.json({ order: updated });
  }

  // Action 2: Confirm that order history (without customerName) was saved to IndexedDB
  if (body.action === "CONFIRM_ARCHIVE") {
    const forcePurge = body.forcePurge === true;
    const shouldDeleteNow = forcePurge || order.customerEnded;

    if (shouldDeleteNow) {
      await prisma.activeOrder.delete({ where: { id: orderId } });
      return NextResponse.json({ purged: true, orderId });
    }

    const updated = await prisma.activeOrder.update({
      where: { id: orderId },
      data: {
        archivedToLocal: true,
        // Clear temporary customerName once archived if already finished
        customerName: null,
        completedAt: order.completedAt ?? new Date(),
      },
      include: { items: true },
    });
    return NextResponse.json({ purged: false, order: updated });
  }

  // Standard status transition
  const nextStatus = body.status as OrderStatus;
  if (!VALID_STATUSES.includes(nextStatus)) {
    return NextResponse.json({ error: "สถานะไม่ถูกต้อง" }, { status: 400 });
  }

  const isTerminal = nextStatus === "COMPLETED" || nextStatus === "CANCELLED";
  const updated = await prisma.activeOrder.update({
    where: { id: orderId },
    data: {
      status: nextStatus,
      completedAt: isTerminal ? new Date() : null,
      calledAt: nextStatus === "READY" ? new Date() : order.calledAt,
    },
    include: { items: true },
  });

  return NextResponse.json({ order: updated });
}
