import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopOwner } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shopId: string; categoryId: string }> }
) {
  const { shopId, categoryId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const existing = await prisma.category.findFirst({
    where: { id: categoryId, shopId },
  });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบหมวดหมู่" }, { status: 404 });
  }

  const body = await request.json();
  const category = await prisma.category.update({
    where: { id: categoryId },
    data: {
      name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name,
      sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : existing.sortOrder,
    },
  });

  return NextResponse.json({ category });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ shopId: string; categoryId: string }> }
) {
  const { shopId, categoryId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await prisma.category.deleteMany({
    where: { id: categoryId, shopId },
  });

  return NextResponse.json({ ok: true });
}
