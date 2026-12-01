"use client";

import { useEffect, useMemo, useState } from "react";
import { Armchair, BarChart3, History, ShoppingBag } from "lucide-react";
import type { HistoryOrderRecord } from "@/types";
import { getOrderHistoryByShop, toLocalDateKey } from "@/lib/storage/indexedDB";
import { formatBaht } from "@/lib/image";
import styles from "./merchant.module.scss";

interface HistoryPanelProps {
  shopId: string;
}

type DateRange = "TODAY" | "7D" | "30D" | "ALL";

export default function HistoryPanel({ shopId }: HistoryPanelProps) {
  const [records, setRecords] = useState<HistoryOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<DateRange>("TODAY");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const data = await getOrderHistoryByShop(shopId);
        if (active) setRecords(data);
      } catch {
        if (active) setRecords([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [shopId]);

  const filtered = useMemo(() => {
    const todayKey = toLocalDateKey(new Date().toISOString());
    const now = Date.now();
    return records.filter((r) => {
      if (range === "ALL") return true;
      if (range === "TODAY") return r.dateKey === todayKey;
      const diffDays = (now - new Date(r.completedAt).getTime()) / (1000 * 86400);
      if (range === "7D") return diffDays <= 7;
      if (range === "30D") return diffDays <= 30;
      return true;
    });
  }, [records, range]);

  const completedOnly = useMemo(
    () => filtered.filter((r) => r.status === "COMPLETED"),
    [filtered]
  );

  const summary = useMemo(() => {
    const totalRevenue = completedOnly.reduce((s, r) => s + r.totalAmount, 0);
    const orderCount = completedOnly.length;
    const avgOrder = orderCount > 0 ? totalRevenue / orderCount : 0;
    const dineInCount = completedOnly.filter((r) => r.orderType === "DINE_IN").length;
    const takeawayCount = completedOnly.filter((r) => r.orderType === "TAKEAWAY").length;

    const itemCounts = new Map<string, { qty: number; revenue: number }>();
    for (const order of completedOnly) {
      for (const item of order.items) {
        const prev = itemCounts.get(item.productName) || { qty: 0, revenue: 0 };
        itemCounts.set(item.productName, {
          qty: prev.qty + item.quantity,
          revenue: prev.revenue + item.unitPrice * item.quantity,
        });
      }
    }
    const topItems = Array.from(itemCounts.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      totalRevenue,
      orderCount,
      avgOrder,
      dineInCount,
      takeawayCount,
      topItems,
    };
  }, [completedOnly]);

  return (
    <>
      <div className={styles.panelHeader}>
        <h2>ประวัติออเดอร์และสรุปยอดขาย (IndexedDB)</h2>
        <div className={styles.filterRow}>
          {(
            [
              ["TODAY", "วันนี้"],
              ["7D", "7 วันล่าสุด"],
              ["30D", "30 วันล่าสุด"],
              ["ALL", "ทั้งหมด"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`${styles.pill} ${
                range === key ? styles.pillActive : ""
              }`}
              onClick={() => setRange(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>ยอดขายรวม</span>
          <span className={styles.statValue}>
            {formatBaht(summary.totalRevenue)}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>ออเดอร์ที่สำเร็จ</span>
          <span className={styles.statValue}>{summary.orderCount}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>เฉลี่ยต่อออเดอร์</span>
          <span className={styles.statValue}>
            {formatBaht(Math.round(summary.avgOrder))}
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>นั่งทาน / กลับบ้าน</span>
          <span className={styles.statValue}>
            {summary.dineInCount} / {summary.takeawayCount}
          </span>
        </div>
      </div>

      {/* Top Selling */}
      {summary.topItems.length > 0 && (
        <section className={styles.card}>
          <h3 className={styles.cardTitle}>
            <BarChart3 size={18} />
            สินค้าขายดี
          </h3>
          <div className={styles.orderItems}>
            {summary.topItems.map((item) => (
              <div key={item.name} className={styles.orderItemRow}>
                <span>
                  {item.name} ({item.qty} รายการ)
                </span>
                <strong>{formatBaht(item.revenue)}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* History list */}
      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          <History size={18} />
          ประวัติออเดอร์ (ไม่เก็บชื่อหรือข้อมูลส่วนตัวลูกค้า)
        </h3>

        {loading ? (
          <p className={styles.orderMeta}>กำลังโหลดข้อมูลจาก IndexedDB...</p>
        ) : filtered.length === 0 ? (
          <div className={styles.emptyBox}>
            ยังไม่มีประวัติออเดอร์ในช่วงเวลาที่เลือก
          </div>
        ) : (
          <div className={styles.orderGrid}>
            {filtered.map((rec) => (
              <div key={rec.id} className={styles.orderCard}>
                <div className={styles.orderCardTop}>
                  <div>
                    <div className={styles.orderTitleRow}>
                      <strong>{rec.orderCode}</strong>
                      <span className={styles.typeBadge}>
                        {rec.orderType === "DINE_IN" ? (
                          <>
                            <Armchair size={12} /> โต๊ะ {rec.tableNumber}
                          </>
                        ) : (
                          <>
                            <ShoppingBag size={12} /> คิว {rec.queueNumber}
                          </>
                        )}
                      </span>
                    </div>
                    <div className={styles.orderMeta}>
                      {new Date(rec.completedAt).toLocaleString("th-TH")}
                    </div>
                  </div>
                  <span
                    className={`${styles.statusBadge} ${
                      rec.status === "COMPLETED"
                        ? styles.stReady
                        : styles.stCancelled
                    }`}
                  >
                    {rec.status === "COMPLETED" ? "สำเร็จ" : "ยกเลิก"}
                  </span>
                </div>

                <div className={styles.orderItems}>
                  {rec.items.map((item, idx) => (
                    <div key={idx} className={styles.orderItemRow}>
                      <span>
                        {item.quantity}× {item.productName}
                      </span>
                      <span>{formatBaht(item.unitPrice * item.quantity)}</span>
                    </div>
                  ))}
                </div>

                <div className={styles.orderItemRow}>
                  <strong>ยอดรวม</strong>
                  <strong>{formatBaht(rec.totalAmount)}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
