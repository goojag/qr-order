import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Called by the customer tracking page once the order is COMPLETED/CANCELLED
 * and the customer finishes viewing the status.
 * If the merchant already confirmed IndexedDB archival, delete the order
 * (and temporary customerName) from PostgreSQL immediately.
 */
export async function POST(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const order = await prisma.activeOrder.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    return NextResponse.json({ ok: true, purged: true });
  }

  if (order.archivedToLocal) {
    await prisma.activeOrder.delete({ where: { id: orderId } });
    return NextResponse.json({ ok: true, purged: true });
  }

  await prisma.activeOrder.update({
    where: { id: orderId },
    data: { customerEnded: true },
  });

  return NextResponse.json({ ok: true, purged: false });
}
