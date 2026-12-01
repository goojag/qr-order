import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopOwner } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  const { shopId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const tableNumber = String(body.tableNumber || "").trim();
  const label = String(body.label || `โต๊ะ ${tableNumber}`).trim();

  if (!tableNumber) {
    return NextResponse.json(
      { error: "กรุณาระบุหมายเลขโต๊ะ" },
      { status: 400 }
    );
  }

  const existing = await prisma.diningTable.findUnique({
    where: { shopId_tableNumber: { shopId, tableNumber } },
  });
  if (existing) {
    return NextResponse.json(
      { error: "หมายเลขโต๊ะนี้มีอยู่แล้ว" },
      { status: 409 }
    );
  }

  const table = await prisma.diningTable.create({
    data: { shopId, tableNumber, label, isActive: true },
  });

  return NextResponse.json({ table }, { status: 201 });
}
