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
  const sortOrder = Number(body.sortOrder) || 0;

  if (!name) {
    return NextResponse.json(
      { error: "กรุณาระบุชื่อหมวดหมู่" },
      { status: 400 }
    );
  }

  const category = await prisma.category.create({
    data: { shopId, name, sortOrder },
  });

  return NextResponse.json({ category }, { status: 201 });
}
