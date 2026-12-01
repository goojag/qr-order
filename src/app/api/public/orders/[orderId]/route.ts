import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await context.params;
  const order = await prisma.activeOrder.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      shop: {
        select: {
          id: true,
          name: true,
          subtitle: true,
          code: true,
          logoUrl: true,
          isOpen: true,
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json(
      { ended: true, message: "ออเดอร์นี้เสร็จสิ้นและสิ้นสุดการติดตามแล้ว" },
      { status: 404 }
    );
  }

  return NextResponse.json({ order });
}
