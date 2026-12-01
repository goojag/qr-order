"use client";

import { FormEvent, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Armchair,
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import type { DiningTableDTO, ShopSummary } from "@/types";
import styles from "./merchant.module.scss";

interface QrTablesPanelProps {
  shop: ShopSummary;
  tables: DiningTableDTO[];
  onRefresh: () => Promise<void>;
}

interface QrItem {
  key: string;
  tableId: string;
  title: string;
  subtitle: string;
  url: string;
  dataUrl: string;
}

export default function QrTablesPanel({
  shop,
  tables,
  onRefresh,
}: QrTablesPanelProps) {
  const [tableNumber, setTableNumber] = useState("");
  const [tableLabel, setTableLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrItems, setQrItems] = useState<QrItem[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyUrl = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(
        () => setCopiedKey((prev) => (prev === key ? null : prev)),
        2000
      );
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    let active = true;
    async function generateAll() {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const list = tables.map((t) => ({
        key: `table_${t.id}`,
        tableId: t.id,
        title: t.label,
        subtitle: `หมายเลขโต๊ะ ${t.tableNumber}`,
        url: `${origin}/s/${shop.code}?table=${encodeURIComponent(t.tableNumber)}`,
      }));

      const generated = await Promise.all(
        list.map(async (item) => ({
          ...item,
          dataUrl: await QRCode.toDataURL(item.url, {
            width: 360,
            margin: 2,
            color: { dark: "#503526", light: "#FFFFFF" },
          }),
        }))
      );

      if (active) setQrItems(generated);
    }

    generateAll();
    return () => {
      active = false;
    };
  }, [shop.code, tables]);

  const handleAddTable = async (e: FormEvent) => {
    e.preventDefault();
    if (!tableNumber.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const num = tableNumber.trim();
      const res = await fetch(`/api/merchant/shops/${shop.id}/tables`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber: num,
          label: tableLabel.trim() || `โต๊ะ ${num}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "เพิ่มโต๊ะไม่สำเร็จ");
      setTableNumber("");
      setTableLabel("");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    if (!confirm("ต้องการลบโต๊ะนี้ใช่หรือไม่?")) return;
    await fetch(`/api/merchant/shops/${shop.id}/tables/${tableId}`, {
      method: "DELETE",
    });
    await onRefresh();
  };

  const downloadQrCardPng = (item: QrItem) => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 760;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FCFAF7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#79513A";
    ctx.fillRect(0, 0, canvas.width, 130);

    ctx.fillStyle = "#FCFAF7";
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(shop.name, canvas.width / 2, 66);

    ctx.font = "22px sans-serif";
    ctx.fillStyle = "#F1E7DC";
    ctx.fillText(`รหัสร้าน: ${shop.code}`, canvas.width / 2, 106);

    ctx.fillStyle = "#F1E7DC";
    ctx.fillRect(100, 160, 400, 64);
    ctx.fillStyle = "#503526";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText(item.title, canvas.width / 2, 203);

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(110, 250, 380, 380);
      ctx.drawImage(img, 125, 265, 350, 350);

      ctx.fillStyle = "#8B7263";
      ctx.font = "20px sans-serif";
      ctx.fillText("สแกน QR Code เพื่อสั่งอาหารที่โต๊ะ", canvas.width / 2, 680);
      ctx.font = "16px sans-serif";
      ctx.fillText("ชำระเงินกับร้านค้าโดยตรง", canvas.width / 2, 712);

      const link = document.createElement("a");
      link.download = `QR_${shop.code}_${item.title.replace(/\s+/g, "_")}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = item.dataUrl;
  };

  return (
    <>
      <div className={`${styles.panelHeader} no-print`}>
        <h2>จัดการโต๊ะและ QR Code ({tables.length} โต๊ะ)</h2>
        {qrItems.length > 0 && (
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => window.print()}
          >
            <Printer size={16} />
            พิมพ์ QR Code ทั้งหมด
          </button>
        )}
      </div>

      {error && <div className={`${styles.alertError} no-print`}>{error}</div>}

      <section className={`${styles.card} no-print`}>
        <h3 className={styles.cardTitle}>
          <Armchair size={18} />
          เพิ่มโต๊ะสำหรับลูกค้าสแกนสั่งอาหาร
        </h3>
        <form className={styles.inlineForm} onSubmit={handleAddTable}>
          <input
            type="text"
            placeholder="หมายเลขโต๊ะ เช่น 01, 02, 05"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="ชื่อแสดงบนหน้าจอ (ไม่บังคับ เช่น โต๊ะ 05)"
            value={tableLabel}
            onChange={(e) => setTableLabel(e.target.value)}
          />
          <button type="submit" className={styles.primaryBtn} disabled={busy}>
            <Plus size={16} />
            เพิ่มโต๊ะ
          </button>
        </form>
      </section>

      {qrItems.length === 0 ? (
        <div className={styles.emptyBox}>
          ยังไม่มีโต๊ะ กรุณาเพิ่มหมายเลขโต๊ะด้านบนเพื่อสร้าง QR Code ประจำโต๊ะ
        </div>
      ) : (
        <div className={styles.qrGrid}>
          {qrItems.map((item) => (
            <div key={item.key} className={styles.qrCard}>
              <span className={styles.typeBadge}>
                <Armchair size={13} /> นั่งทานที่ร้าน
              </span>
              <div className={styles.qrLabel}>
                {shop.name} — {item.title}
              </div>
              <img
                src={item.dataUrl}
                alt={`QR Code ${item.title}`}
                className={styles.qrImage}
              />
              <div className={styles.qrUrl}>{item.subtitle}</div>

              <div className={`${styles.orderActions} no-print`}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => downloadQrCardPng(item)}
                >
                  <Download size={14} />
                  ดาวน์โหลด PNG
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => handleCopyUrl(item.key, item.url)}
                >
                  {copiedKey === item.key ? (
                    <>
                      <Check size={14} />
                      คัดลอกแล้ว
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      คัดลอกลิงก์
                    </>
                  )}
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.secondaryBtn}
                >
                  <ExternalLink size={14} />
                  เปิดดู
                </a>
                <button
                  type="button"
                  className={styles.dangerBtn}
                  onClick={() => handleDeleteTable(item.tableId)}
                  aria-label="ลบโต๊ะ"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
