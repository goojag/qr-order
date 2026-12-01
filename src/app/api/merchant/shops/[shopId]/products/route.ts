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
  const name = String(body.name || "").trim();
  const price = Number(body.price);
  const description = body.description ? String(body.description).trim() : null;
  const imageUrl = body.imageUrl ? String(body.imageUrl) : null;
  const isAvailable = body.isAvailable !== false;
  let categoryId: string | null = body.categoryId ? String(body.categoryId) : null;

  if (!name || Number.isNaN(price) || price < 0) {
    return NextResponse.json(
      { error: "กรุณาระบุชื่อสินค้าและราคาที่ถูกต้อง" },
      { status: 400 }
    );
  }

  if (categoryId) {
    const cat = await prisma.category.findFirst({
      where: { id: categoryId, shopId },
    });
    if (!cat) categoryId = null;
  }

  const product = await prisma.product.create({
    data: {
      shopId,
      categoryId,
      name,
      description,
      price,
      imageUrl,
      isAvailable,
      sortOrder: Number(body.sortOrder) || 0,
    },
  });

  return NextResponse.json({ product }, { status: 201 });
}
