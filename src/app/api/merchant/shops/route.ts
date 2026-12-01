import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionOwner, normalizeShopCode } from "@/lib/auth";
import type { OrderMode } from "@prisma/client";

const VALID_MODES: OrderMode[] = ["DINE_IN", "TAKEAWAY", "BOTH"];

export async function GET() {
  const owner = await getSessionOwner();
  if (!owner) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }
  const shops = await prisma.shop.findMany({
    where: { ownerId: owner.id },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ shops });
}

export async function POST(request: Request) {
  try {
    const owner = await getSessionOwner();
    if (!owner) {
      return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name || "").trim();
    const subtitle = body.subtitle ? String(body.subtitle).trim() : null;
    const rawCode = String(body.code || "");
    const code =
      normalizeShopCode(rawCode) ||
      `SHOP${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const logoUrl = body.logoUrl ? String(body.logoUrl) : null;
    const orderMode: OrderMode = VALID_MODES.includes(body.orderMode)
      ? body.orderMode
      : "DINE_IN";
    const allowPreOrder = body.allowPreOrder !== false;
    const queuePrefix =
      String(body.queuePrefix || "Q")
        .trim()
        .toUpperCase()
        .slice(0, 4) || "Q";

    if (!name) {
      return NextResponse.json(
        { error: "กรุณาระบุชื่อร้านค้า" },
        { status: 400 }
      );
    }

    const existing = await prisma.shop.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json(
        { error: "รหัสร้านนี้ถูกใช้งานแล้ว กรุณาเปลี่ยนรหัสร้าน" },
        { status: 409 }
      );
    }

    const shop = await prisma.shop.create({
      data: {
        ownerId: owner.id,
        name,
        subtitle,
        code,
        logoUrl,
        orderMode,
        allowPreOrder,
        queuePrefix,
        isOpen: true,
      },
    });

    return NextResponse.json({ shop }, { status: 201 });
  } catch (err) {
    console.error("Create shop error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างร้านค้าได้" },
      { status: 500 }
    );
  }
}
