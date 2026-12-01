import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopOwner } from "@/lib/auth";
import type { OrderMode } from "@prisma/client";

const VALID_MODES: OrderMode[] = ["DINE_IN", "TAKEAWAY", "BOTH"];

export async function POST(
  request: Request,
  context: { params: Promise<{ shopId: string }> }
) {
  try {
    const { shopId } = await context.params;
    const auth = await requireShopOwner(shopId);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const mode = body.mode === "replace" ? "replace" : "merge";
    const payload = body.payload;

    if (!payload || typeof payload !== "object") {
      return NextResponse.json(
        { error: "รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // 1. Update shop metadata if provided
      if (payload.shop && typeof payload.shop === "object") {
        const s = payload.shop;
        await tx.shop.update({
          where: { id: shopId },
          data: {
            name: typeof s.name === "string" && s.name.trim() ? s.name.trim() : undefined,
            subtitle: s.subtitle !== undefined ? (s.subtitle ? String(s.subtitle) : null) : undefined,
            logoUrl: s.logoUrl !== undefined ? (s.logoUrl ? String(s.logoUrl) : null) : undefined,
            orderMode: VALID_MODES.includes(s.orderMode) ? s.orderMode : undefined,
            allowPreOrder:
              typeof s.allowPreOrder === "boolean" ? s.allowPreOrder : undefined,
            queuePrefix:
              typeof s.queuePrefix === "string" && s.queuePrefix.trim()
                ? s.queuePrefix.trim().toUpperCase().slice(0, 4)
                : undefined,
          },
        });
      }

      if (mode === "replace") {
        await tx.product.deleteMany({ where: { shopId } });
        await tx.category.deleteMany({ where: { shopId } });
        await tx.diningTable.deleteMany({ where: { shopId } });
      }

      // 2. Categories
      const categoryMap = new Map<string, string>();
      const existingCats = await tx.category.findMany({ where: { shopId } });
      for (const c of existingCats) {
        categoryMap.set(c.name.toLowerCase(), c.id);
      }

      if (Array.isArray(payload.categories)) {
        for (let i = 0; i < payload.categories.length; i++) {
          const raw = payload.categories[i];
          const name = String(raw?.name || "").trim();
          if (!name) continue;
          const key = name.toLowerCase();
          if (!categoryMap.has(key)) {
            const created = await tx.category.create({
              data: {
                shopId,
                name,
                sortOrder: Number(raw?.sortOrder) || i,
              },
            });
            categoryMap.set(key, created.id);
          }
        }
      }

      // 3. Products
      if (Array.isArray(payload.products)) {
        for (let i = 0; i < payload.products.length; i++) {
          const raw = payload.products[i];
          const name = String(raw?.name || "").trim();
          const price = Number(raw?.price);
          if (!name || Number.isNaN(price) || price < 0) continue;

          const catName = raw?.categoryName
            ? String(raw.categoryName).trim().toLowerCase()
            : null;
          const categoryId = catName ? (categoryMap.get(catName) ?? null) : null;

          await tx.product.create({
            data: {
              shopId,
              categoryId,
              name,
              description: raw?.description ? String(raw.description) : null,
              price,
              imageUrl: raw?.imageUrl ? String(raw.imageUrl) : null,
              isAvailable: raw?.isAvailable !== false,
              sortOrder: Number(raw?.sortOrder) || i,
            },
          });
        }
      }

      // 4. Tables
      if (Array.isArray(payload.tables)) {
        for (const raw of payload.tables) {
          const tableNumber = String(raw?.tableNumber || "").trim();
          if (!tableNumber) continue;
          const label = String(raw?.label || `โต๊ะ ${tableNumber}`).trim();
          await tx.diningTable.upsert({
            where: { shopId_tableNumber: { shopId, tableNumber } },
            create: {
              shopId,
              tableNumber,
              label,
              isActive: raw?.isActive !== false,
            },
            update: {
              label,
              isActive: raw?.isActive !== false,
            },
          });
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Import error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถนำเข้าข้อมูลได้" },
      { status: 500 }
    );
  }
}
