import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeShopCode } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normalized = normalizeShopCode(code);

    const shop = await prisma.shop.findUnique({
      where: { code: normalized },
      select: {
        id: true,
        name: true,
        subtitle: true,
        code: true,
        logoUrl: true,
        orderMode: true,
        allowPreOrder: true,
        isOpen: true,
        categories: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: { id: true, name: true, sortOrder: true },
        },
        products: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            id: true,
            categoryId: true,
            name: true,
            description: true,
            price: true,
            imageUrl: true,
            isAvailable: true,
            sortOrder: true,
          },
        },
        tables: {
          where: { isActive: true },
          orderBy: { tableNumber: "asc" },
          select: { id: true, tableNumber: true, label: true },
        },
      },
    });

    if (!shop) {
      return NextResponse.json(
        { error: "ไม่พบร้านค้าตามรหัสที่ระบุ" },
        { status: 404 }
      );
    }

    return NextResponse.json({ shop });
  } catch (err) {
    console.error("Public shop fetch error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลร้านค้าได้" },
      { status: 500 }
    );
  }
}
