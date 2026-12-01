import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopOwner } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shopId: string; productId: string }> }
) {
  const { shopId, productId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const existing = await prisma.product.findFirst({
    where: { id: productId, shopId },
  });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบสินค้า" }, { status: 404 });
  }

  const body = await request.json();
  const data: Record<string, unknown> = {};

  if (typeof body.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }
  if (body.description !== undefined) {
    data.description = body.description ? String(body.description).trim() : null;
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isNaN(price) && price >= 0) data.price = price;
  }
  if (body.imageUrl !== undefined) {
    data.imageUrl = body.imageUrl ? String(body.imageUrl) : null;
  }
  if (typeof body.isAvailable === "boolean") {
    data.isAvailable = body.isAvailable;
  }
  if (body.categoryId !== undefined) {
    if (body.categoryId === null || body.categoryId === "") {
      data.categoryId = null;
    } else {
      const cat = await prisma.category.findFirst({
        where: { id: String(body.categoryId), shopId },
      });
      data.categoryId = cat ? cat.id : null;
    }
  }

  const product = await prisma.product.update({
    where: { id: productId },
    data,
  });

  return NextResponse.json({ product });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ shopId: string; productId: string }> }
) {
  const { shopId, productId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await prisma.product.deleteMany({
    where: { id: productId, shopId },
  });

  return NextResponse.json({ ok: true });
}
