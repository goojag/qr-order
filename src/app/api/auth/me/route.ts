import { NextResponse } from "next/server";
import { getSessionOwner } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const owner = await getSessionOwner();
    if (!owner) {
      return NextResponse.json({ owner: null, shops: [] }, { status: 401 });
    }
    const shops = await prisma.shop.findMany({
      where: { ownerId: owner.id },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ owner, shops });
  } catch (err) {
    console.error("Auth me error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดข้อมูลผู้ใช้ได้" },
      { status: 500 }
    );
  }
}
