import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopOwner } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  const { shopId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  // Auto-purge completed/cancelled orders that were already confirmed saved to IndexedDB
  // AND either the customer ended tracking or grace period (90s) passed
  const graceCutoff = new Date(Date.now() - 90 * 1000);
  await prisma.activeOrder.deleteMany({
    where: {
      shopId,
      archivedToLocal: true,
      OR: [
        { customerEnded: true },
        { completedAt: { lte: graceCutoff } },
      ],
    },
  });

  const orders = await prisma.activeOrder.findMany({
    where: { shopId },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ orders });
}
