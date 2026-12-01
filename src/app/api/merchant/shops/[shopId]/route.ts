import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeShopCode, requireShopOwner } from "@/lib/auth";
import type { OrderMode } from "@prisma/client";

const VALID_MODES: OrderMode[] = ["DINE_IN", "TAKEAWAY", "BOTH"];

export async function GET(
  _req: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  const { shopId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    include: {
      categories: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      products: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      tables: { orderBy: [{ tableNumber: "asc" }] },
    },
  });

  return NextResponse.json({ shop });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  try {
    const { shopId } = await context.params;
    const auth = await requireShopOwner(shopId);
    if (auth.error || !auth.shop) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (body.subtitle !== undefined) {
      data.subtitle = body.subtitle ? String(body.subtitle).trim() : null;
    }
    if (typeof body.code === "string" && body.code.trim()) {
      const normalized = normalizeShopCode(body.code);
      if (!normalized) {
        return NextResponse.json(
          { error: "รหัสร้านต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข" },
          { status: 400 }
        );
      }
      if (normalized !== auth.shop.code) {
        const dup = await prisma.shop.findUnique({
          where: { code: normalized },
        });
        if (dup) {
          return NextResponse.json(
            { error: "รหัสร้านนี้ถูกใช้งานแล้ว" },
            { status: 409 }
          );
        }
        data.code = normalized;
      }
    }
    if (body.logoUrl !== undefined) {
      data.logoUrl = body.logoUrl ? String(body.logoUrl) : null;
    }
    if (VALID_MODES.includes(body.orderMode)) {
      data.orderMode = body.orderMode;
    }
    if (typeof body.allowPreOrder === "boolean") {
      data.allowPreOrder = body.allowPreOrder;
    }
    if (typeof body.isOpen === "boolean") {
      data.isOpen = body.isOpen;
    }
    if (typeof body.queuePrefix === "string" && body.queuePrefix.trim()) {
      data.queuePrefix = body.queuePrefix.trim().toUpperCase().slice(0, 4);
    }
    if (body.resetQueue === true) {
      data.currentQueueNumber = 0;
    }

    const updated = await prisma.shop.update({
      where: { id: shopId },
      data,
    });

    return NextResponse.json({ shop: updated });
  } catch (err) {
    console.error("Update shop error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถบันทึกการตั้งค่าร้านได้" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  const { shopId } = await context.params;
  const auth = await requireShopOwner(shopId);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  await prisma.shop.delete({ where: { id: shopId } });
  return NextResponse.json({ ok: true });
}
