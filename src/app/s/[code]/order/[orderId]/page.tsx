"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Armchair,
  ArrowLeft,
  Banknote,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import type { OrderStatus, OrderType } from "@/types";
import { removeTrackedOrder } from "@/lib/storage/localStorage";
import { formatBaht } from "@/lib/image";
import styles from "./tracking.module.scss";

interface TrackedOrderDetail {
  id: string;
  orderCode: string;
  orderType: OrderType;
  tableNumber: string | null;
  queueNumber: string | null;
  customerName: string | null;
  pickupTime: string | null;
  note: string | null;
  status: OrderStatus;
  totalAmount: number;
  calledAt: string | null;
  createdAt: string;
  items: {
    id: string;
    productName: string;
    unitPrice: number;
    quantity: number;
    note: string | null;
  }[];
  shop: {
    name: string;
    code: string;
  };
}

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "PENDING", label: "ได้รับออเดอร์แล้ว รอร้านยืนยัน" },
  { key: "PREPARING", label: "กำลังเตรียมสินค้า" },
  { key: "READY", label: "พร้อมเสิร์ฟ / พร้อมรับสินค้า" },
  { key: "COMPLETED", label: "เสร็จสิ้น" },
];

export default function CustomerOrderTrackingPage() {
  const params = useParams<{ code: string; orderId: string }>();
  const router = useRouter();
  const shopCode = String(params.code || "").toUpperCase();
  const orderId = String(params.orderId || "");

  const [order, setOrder] = useState<TrackedOrderDetail | null>(null);
  const [ended, setEnded] = useState(false);
  const [loading, setLoading] = useState(true);
  const ackSentRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function poll() {
      try {
        const res = await fetch(
          `/api/public/orders/${encodeURIComponent(orderId)}`,
          { cache: "no-store" }
        );
        if (res.status === 404) {
          if (!active) return;
          setEnded(true);
          removeTrackedOrder(shopCode, orderId);
          setLoading(false);
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (data.order) {
          setOrder(data.order);
          // When terminal state is reached and displayed to customer, signal tracking end
          if (
            (data.order.status === "COMPLETED" ||
              data.order.status === "CANCELLED") &&
            !ackSentRef.current
          ) {
            ackSentRef.current = true;
            removeTrackedOrder(shopCode, orderId);
            fetch(`/api/public/orders/${encodeURIComponent(orderId)}/end`, {
              method: "POST",
            }).catch(() => {});
          }
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (active) setLoading(false);
      }
    }

    poll();
    const timer = setInterval(poll, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [orderId, shopCode]);

  const handleFinishAndReturn = async () => {
    removeTrackedOrder(shopCode, orderId);
    if (!ackSentRef.current) {
      ackSentRef.current = true;
      await fetch(`/api/public/orders/${encodeURIComponent(orderId)}/end`, {
        method: "POST",
      }).catch(() => {});
    }
    const returnUrl =
      order?.orderType === "DINE_IN" && order.tableNumber
        ? `/s/${shopCode}?table=${encodeURIComponent(order.tableNumber)}`
        : order?.orderType === "TAKEAWAY"
          ? `/s/${shopCode}?type=takeaway`
          : `/s/${shopCode}`;
    router.push(returnUrl);
  };

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.centerBox}>กำลังตรวจสอบสถานะออเดอร์...</div>
      </main>
    );
  }

  if (ended || !order) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <div className={styles.card}>
            <div className={styles.centerBox} style={{ minHeight: "auto", padding: "20px 0" }}>
              <CheckCircle2 size={44} color="#2B6A45" />
              <h2>ออเดอร์เสร็จสิ้นแล้ว</h2>
              <p>
                ขอบคุณที่ใช้บริการ ออเดอร์นี้ได้สิ้นสุดการติดตามและลบข้อมูลชั่วคราวออกจากระบบแล้ว
              </p>
              <Link href={`/s/${shopCode}`} className={styles.primaryBtn}>
                กลับไปสั่งสินค้าเพิ่ม
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const stepIndex = STEPS.findIndex((s) => s.key === order.status);
  const isFinished =
    order.status === "COMPLETED" || order.status === "CANCELLED";

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.topBar}>
          <Link
            href={
              order.orderType === "DINE_IN" && order.tableNumber
                ? `/s/${shopCode}?table=${encodeURIComponent(order.tableNumber)}`
                : `/s/${shopCode}?type=takeaway`
            }
            className={styles.backBtn}
          >
            <ArrowLeft size={16} />
            สั่งสินค้าเพิ่ม
          </Link>
          <span style={{ fontSize: "0.85rem", color: "#8B7263" }}>
            {order.shop.name}
          </span>
        </div>

        <section className={styles.card}>
          <div className={styles.heroBadge}>
            <span className={styles.heroLabel}>
              {order.orderType === "DINE_IN" ? (
                <>
                  <Armchair size={16} />
                  นั่งทานที่ร้าน
                </>
              ) : (
                <>
                  <ShoppingBag size={16} />
                  ซื้อกลับบ้าน • หมายเลขคิว
                </>
              )}
            </span>
            <div className={styles.heroValue}>
              {order.orderType === "DINE_IN"
                ? `โต๊ะ ${order.tableNumber}`
                : order.queueNumber || order.orderCode}
            </div>
            {order.orderType === "TAKEAWAY" && order.customerName && (
              <div className={styles.customerName}>คุณ {order.customerName}</div>
            )}
            {order.pickupTime && (
              <div className={styles.heroLabel} style={{ fontWeight: 600, color: "#79513A" }}>
                <Clock size={15} />
                นัดรับที่ร้านเวลา {order.pickupTime} น.
              </div>
            )}
          </div>

          {order.status === "READY" && (
            <div className={styles.readyCallout}>
              <BellRing size={20} />
              <span>
                {order.orderType === "TAKEAWAY"
                  ? "สินค้าพร้อมแล้ว! กรุณามารับสินค้าที่เคาน์เตอร์"
                  : "ออเดอร์ของคุณพร้อมเสิร์ฟแล้ว!"}
              </span>
            </div>
          )}

          {order.status === "CANCELLED" && (
            <div className={styles.cancelledCallout}>
              <XCircle size={20} />
              <span>ออเดอร์นี้ถูกยกเลิกโดยร้านค้า</span>
            </div>
          )}

          {order.status !== "CANCELLED" && (
            <div className={styles.steps}>
              {STEPS.map((s, idx) => {
                const isDone = idx < stepIndex || order.status === "COMPLETED";
                const isCurrent = idx === stepIndex && order.status !== "COMPLETED";
                return (
                  <div
                    key={s.key}
                    className={`${styles.step} ${
                      isCurrent
                        ? styles.stepActive
                        : isDone
                          ? styles.stepDone
                          : ""
                    }`}
                  >
                    <div className={styles.stepDot}>
                      {s.key === "PENDING" && <Clock size={15} />}
                      {s.key === "PREPARING" && <ChefHat size={15} />}
                      {s.key === "READY" && <BellRing size={15} />}
                      {s.key === "COMPLETED" && <CheckCircle2 size={15} />}
                    </div>
                    <span>{s.label}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className={styles.divider} />

          <h3 className={styles.sectionTitle}>รายการสินค้า</h3>
          <div className={styles.itemList}>
            {order.items.map((item) => (
              <div key={item.id} className={styles.itemRow}>
                <div>
                  <div>
                    {item.productName} × {item.quantity}
                  </div>
                  {item.note && (
                    <div className={styles.itemNote}>หมายเหตุ: {item.note}</div>
                  )}
                </div>
                <div>{formatBaht(item.unitPrice * item.quantity)}</div>
              </div>
            ))}
          </div>

          {order.note && (
            <div className={styles.itemNote}>หมายเหตุรวม: {order.note}</div>
          )}

          <div className={styles.divider} />

          <div className={styles.totalRow}>
            <span>ยอดรวม</span>
            <span>{formatBaht(order.totalAmount)}</span>
          </div>

          <div className={styles.payNotice}>
            <Banknote size={18} />
            <span>ชำระเงินกับร้านค้าโดยตรง</span>
          </div>

          {isFinished && (
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={handleFinishAndReturn}
            >
              สิ้นสุดการติดตามและกลับหน้าร้าน
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
