import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeShopCode } from "@/lib/auth";
import type { OrderType } from "@prisma/client";

function todayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normalized = normalizeShopCode(code);

    const shop = await prisma.shop.findUnique({
      where: { code: normalized },
      include: { tables: true, products: true },
    });

    if (!shop) {
      return NextResponse.json({ error: "ไม่พบร้านค้า" }, { status: 404 });
    }
    if (!shop.isOpen) {
      return NextResponse.json(
        { error: "ขณะนี้ร้านปิดให้บริการชั่วคราว" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const orderType: OrderType = "DINE_IN";

    let tableNumber: string | null = null;
    const customerName: string | null = null;
    const pickupTime: string | null = null;

    const reqTable = String(body.tableNumber || "").trim();
    const matchedTable = shop.tables.find(
      (t) => t.isActive && t.tableNumber === reqTable
    );
    if (!matchedTable) {
      return NextResponse.json(
        { error: "ไม่พบหมายเลขโต๊ะที่ระบุ กรุณาสแกน QR Code ประจำโต๊ะใหม่" },
        { status: 400 }
      );
    }
    tableNumber = matchedTable.tableNumber;

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json(
        { error: "กรุณาเลือกสินค้าอย่างน้อย 1 รายการ" },
        { status: 400 }
      );
    }

    const productMap = new Map(shop.products.map((p) => [p.id, p]));
    const validatedItems: {
      productId: string;
      productName: string;
      unitPrice: number;
      quantity: number;
      note: string | null;
    }[] = [];

    let totalAmount = 0;

    for (const item of rawItems) {
      const product = productMap.get(String(item.productId || ""));
      const qty = Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1)));
      if (!product || !product.isAvailable) {
        return NextResponse.json(
          { error: "มีสินค้าบางรายการไม่พร้อมจำหน่าย กรุณารีเฟรชหน้าจอ" },
          { status: 400 }
        );
      }
      validatedItems.push({
        productId: product.id,
        productName: product.name,
        unitPrice: product.price,
        quantity: qty,
        note: item.note ? String(item.note).trim().slice(0, 120) : null,
      });
      totalAmount += product.price * qty;
    }

    const orderNote = body.note ? String(body.note).trim().slice(0, 200) : null;

    const createdOrder = await prisma.$transaction(async (tx) => {
      const shortSuffix = String(Date.now()).slice(-4);
      const orderCode = `T${tableNumber}-${shortSuffix}`;

      return tx.activeOrder.create({
        data: {
          shopId: shop.id,
          orderCode,
          orderType,
          tableNumber,
          queueNumber: null,
          customerName,
          pickupTime,
          note: orderNote,
          status: "PENDING",
          totalAmount,
          items: {
            create: validatedItems,
          },
        },
        include: { items: true },
      });
    });

    return NextResponse.json({ order: createdOrder }, { status: 201 });
  } catch (err) {
    console.error("Create public order error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถส่งออเดอร์ได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}
