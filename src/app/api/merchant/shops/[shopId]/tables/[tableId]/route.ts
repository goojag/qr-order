import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopOwner } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shopId: string; tableId: string }> }
) {
  const { shopId, tableId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const existing = await prisma.diningTable.findFirst({
    where: { id: tableId, shopId },
  });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบโต๊ะ" }, { status: 404 });
  }

  const body = await request.json();
  const table = await prisma.diningTable.update({
    where: { id: tableId },
    data: {
      label: typeof body.label === "string" && body.label.trim() ? body.label.trim() : existing.label,
      isActive: typeof body.isActive === "boolean" ? body.isActive : existing.isActive,
    },
  });

  return NextResponse.json({ table });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ shopId: string; tableId: string }> }
) {
  const { shopId, tableId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await prisma.diningTable.deleteMany({
    where: { id: tableId, shopId },
  });

  return NextResponse.json({ ok: true });
}
