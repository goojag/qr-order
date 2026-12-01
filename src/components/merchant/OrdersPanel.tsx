"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Armchair,
  BellRing,
  CheckCircle2,
  ChefHat,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import type { ActiveOrderDTO, OrderStatus } from "@/types";
import { saveCompletedOrderToIndexedDB } from "@/lib/storage/indexedDB";
import { playNewOrderSound } from "@/lib/sound";
import { formatBaht } from "@/lib/image";
import styles from "./merchant.module.scss";

interface OrdersPanelProps {
  shopId: string;
  soundEnabled: boolean;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "รอยืนยัน",
  PREPARING: "กำลังเตรียม",
  READY: "พร้อมเสิร์ฟ",
  COMPLETED: "เสร็จสิ้น (รอบันทึก)",
  CANCELLED: "ยกเลิก",
};

export default function OrdersPanel({
  shopId,
  soundEnabled,
}: OrdersPanelProps) {
  const [orders, setOrders] = useState<ActiveOrderDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const knownIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch(`/api/merchant/shops/${shopId}/orders`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: ActiveOrderDTO[] = data.orders || [];

      if (!firstLoadRef.current) {
        const hasNewPending = list.some(
          (o) => o.status === "PENDING" && !knownIdsRef.current.has(o.id)
        );
        if (hasNewPending && soundEnabled) {
          playNewOrderSound();
        }
      }
      firstLoadRef.current = false;
      knownIdsRef.current = new Set(list.map((o) => o.id));
      setOrders(list);
    } finally {
      setLoading(false);
    }
  }, [shopId, soundEnabled]);

  useEffect(() => {
    firstLoadRef.current = true;
    knownIdsRef.current = new Set();
    setLoading(true);
    fetchOrders();
    const interval = setInterval(fetchOrders, 3500);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const updateStatus = async (order: ActiveOrderDTO, status: OrderStatus) => {
    setBusyId(order.id);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/merchant/shops/${shopId}/orders/${order.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      if (!res.ok) return;
      const data = await res.json();
      const updated: ActiveOrderDTO = data.order;

      if (status === "COMPLETED" || status === "CANCELLED") {
        await saveCompletedOrderToIndexedDB(updated, status);
        const archiveRes = await fetch(
          `/api/merchant/shops/${shopId}/orders/${order.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "CONFIRM_ARCHIVE" }),
          }
        );
        const archiveData = await archiveRes.json();
        setNotice(
          archiveData.purged
            ? `บันทึกประวัติออเดอร์โต๊ะ ${order.tableNumber || order.orderCode} ลง IndexedDB และลบออกจาก Database แล้ว`
            : `บันทึกประวัติออเดอร์โต๊ะ ${order.tableNumber || order.orderCode} ลง IndexedDB แล้ว`
        );
      }

      await fetchOrders();
    } finally {
      setBusyId(null);
    }
  };

  const handleForcePurge = async (order: ActiveOrderDTO) => {
    setBusyId(order.id);
    try {
      if (!order.archivedToLocal) {
        await saveCompletedOrderToIndexedDB(
          order,
          order.status === "CANCELLED" ? "CANCELLED" : "COMPLETED"
        );
      }
      await fetch(`/api/merchant/shops/${shopId}/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CONFIRM_ARCHIVE", forcePurge: true }),
      });
      await fetchOrders();
    } finally {
      setBusyId(null);
    }
  };

  const badgeClass = (status: OrderStatus) => {
    switch (status) {
      case "PENDING":
        return styles.stPending;
      case "PREPARING":
        return styles.stPreparing;
      case "READY":
        return styles.stReady;
      case "CANCELLED":
        return styles.stCancelled;
      default:
        return styles.stDone;
    }
  };

  return (
    <>
      <div className={styles.panelHeader}>
        <h2>รับออเดอร์ ({orders.length})</h2>
        <button
          type="button"
          className={styles.secondaryBtn}
          onClick={fetchOrders}
        >
          <RefreshCw size={15} />
          รีเฟรช
        </button>
      </div>

      {notice && <div className={styles.alertSuccess}>{notice}</div>}

      {loading ? (
        <div className={styles.emptyBox}>กำลังโหลดรายการออเดอร์...</div>
      ) : orders.length === 0 ? (
        <div className={styles.emptyBox}>
          ยังไม่มีออเดอร์ที่กำลังดำเนินการในขณะนี้
        </div>
      ) : (
        <div className={styles.orderGrid}>
          {orders.map((order) => (
            <article key={order.id} className={styles.orderCard}>
              <div className={styles.orderCardTop}>
                <div className={styles.orderIdentity}>
                  <div className={styles.orderTitleRow}>
                    <span className={styles.orderCode}>
                      โต๊ะ {order.tableNumber || "-"}
                    </span>
                    <span className={styles.typeBadge}>
                      <Armchair size={13} /> นั่งทานที่ร้าน
                    </span>
                  </div>
                  <div className={styles.orderMeta}>
                    เวลา:{" "}
                    {new Date(order.createdAt).toLocaleTimeString("th-TH", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    • รหัส {order.orderCode}
                  </div>
                </div>

                <span
                  className={`${styles.statusBadge} ${badgeClass(order.status)}`}
                >
                  {STATUS_LABEL[order.status]}
                </span>
              </div>

              <div className={styles.orderItems}>
                {order.items.map((item) => (
                  <div key={item.id} className={styles.orderItemRow}>
                    <div>
                      <div>
                        <strong>{item.quantity}×</strong> {item.productName}
                      </div>
                      {item.note && (
                        <div className={styles.itemSubNote}>
                          หมายเหตุ: {item.note}
                        </div>
                      )}
                    </div>
                    <span>{formatBaht(item.unitPrice * item.quantity)}</span>
                  </div>
                ))}
                {order.note && (
                  <div className={styles.itemSubNote}>
                    หมายเหตุรวม: {order.note}
                  </div>
                )}
              </div>

              <div className={styles.orderItemRow}>
                <strong>ยอดรวม</strong>
                <strong>{formatBaht(order.totalAmount)}</strong>
              </div>

              <div className={styles.orderActions}>
                {order.status === "PENDING" && (
                  <>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={busyId === order.id}
                      onClick={() => updateStatus(order, "PREPARING")}
                    >
                      <ChefHat size={15} />
                      รับออเดอร์ / กำลังเตรียม
                    </button>
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      disabled={busyId === order.id}
                      onClick={() => updateStatus(order, "CANCELLED")}
                    >
                      <XCircle size={15} />
                      ยกเลิก
                    </button>
                  </>
                )}

                {order.status === "PREPARING" && (
                  <button
                    type="button"
                    className={styles.successBtn}
                    disabled={busyId === order.id}
                    onClick={() => updateStatus(order, "READY")}
                  >
                    <BellRing size={15} />
                    พร้อมเสิร์ฟ
                  </button>
                )}

                {order.status === "READY" && (
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={busyId === order.id}
                    onClick={() => updateStatus(order, "COMPLETED")}
                  >
                    <CheckCircle2 size={15} />
                    เสร็จสิ้น &amp; บันทึกประวัติ
                  </button>
                )}

                {(order.status === "COMPLETED" ||
                  order.status === "CANCELLED") && (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    disabled={busyId === order.id}
                    onClick={() => handleForcePurge(order)}
                  >
                    <Trash2 size={15} />
                    ปิดและลบออกจากระบบทันที
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
