"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { Download, ImagePlus, Save, Settings, Trash2, Upload } from "lucide-react";
import type {
  BackupPayload,
  CategoryDTO,
  DiningTableDTO,
  ProductDTO,
  ShopSummary,
} from "@/types";
import { compressImageFile } from "@/lib/image";
import {
  getOrderHistoryByShop,
  importShopHistoryToIndexedDB,
} from "@/lib/storage/indexedDB";
import styles from "./merchant.module.scss";

interface SettingsBackupPanelProps {
  shop: ShopSummary;
  categories: CategoryDTO[];
  products: ProductDTO[];
  tables: DiningTableDTO[];
  onRefresh: () => Promise<void>;
}

export default function SettingsBackupPanel({
  shop,
  categories,
  products,
  tables,
  onRefresh,
}: SettingsBackupPanelProps) {
  const [name, setName] = useState(shop.name);
  const [subtitle, setSubtitle] = useState(shop.subtitle || "");
  const [code, setCode] = useState(shop.code);
  const [logoUrl, setLogoUrl] = useState<string | null>(shop.logoUrl);

  const [saving, setSaving] = useState(false);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 360, 0.82);
      setLogoUrl(dataUrl);
    } catch {
      setError("ไม่สามารถอัปโหลดโลโก้ได้");
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/merchant/shops/${shop.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          subtitle: subtitle.trim() || null,
          code: code.trim(),
          logoUrl,
          orderMode: "DINE_IN",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "บันทึกการตั้งค่าไม่สำเร็จ");
      setMessage("บันทึกข้อมูลร้านค้าเรียบร้อยแล้ว");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = async () => {
    setError(null);
    setMessage(null);
    try {
      const history = await getOrderHistoryByShop(shop.id);
      const catMap = new Map(categories.map((c) => [c.id, c.name]));

      const payload: BackupPayload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        shop: {
          name: shop.name,
          subtitle: shop.subtitle,
          logoUrl: shop.logoUrl,
          orderMode: "DINE_IN",
          isOpen: shop.isOpen,
          queuePrefix: shop.queuePrefix,
        },
        categories: categories.map((c) => ({
          name: c.name,
          sortOrder: c.sortOrder,
        })),
        products: products.map((p) => ({
          name: p.name,
          description: p.description,
          price: p.price,
          imageUrl: p.imageUrl,
          isAvailable: p.isAvailable,
          sortOrder: p.sortOrder,
          categoryName: p.categoryId ? (catMap.get(p.categoryId) ?? null) : null,
        })),
        tables: tables.map((t) => ({
          tableNumber: t.tableNumber,
          label: t.label,
          isActive: t.isActive,
        })),
        history,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qr-order-backup-${shop.code}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage("ส่งออกไฟล์สำรองข้อมูลเรียบร้อยแล้ว");
    } catch {
      setError("ไม่สามารถส่งออกข้อมูลสำรองได้");
    }
  };

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;

      const res = await fetch(`/api/merchant/shops/${shop.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: importMode, payload: parsed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "นำเข้าข้อมูลร้านไม่สำเร็จ");

      let historyCount = 0;
      if (Array.isArray(parsed.history)) {
        historyCount = await importShopHistoryToIndexedDB(
          shop.id,
          parsed.history,
          importMode
        );
      }

      setMessage(
        `นำเข้าข้อมูลสำเร็จ (เมนู/โต๊ะ และประวัติยอดขาย ${historyCount} รายการ)`
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไฟล์สำรองข้อมูลไม่ถูกต้อง"
      );
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  return (
    <>
      <div className={styles.panelHeader}>
        <h2>ตั้งค่าร้านค้าและสำรองข้อมูล</h2>
      </div>

      {message && <div className={styles.alertSuccess}>{message}</div>}
      {error && <div className={styles.alertError}>{error}</div>}

      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          <Settings size={18} />
          ข้อมูลร้านค้า
        </h3>

        <form className={styles.formGrid} onSubmit={handleSaveSettings}>
          <div className={styles.field}>
            <label htmlFor="shopName">ชื่อร้านค้า *</label>
            <input
              id="shopName"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="shopSubtitle">
              คำอธิบายสั้นๆ (เช่น Food &amp; Drink)
            </label>
            <input
              id="shopSubtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="shopCode">รหัสร้าน (ใช้ในลิงก์ QR Code)</label>
            <input
              id="shopCode"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </div>

          <div className={styles.field}>
            <label>โลโก้ร้านค้า</label>
            {logoUrl ? (
              <div className={styles.uploadPreviewCard}>
                <div className={styles.uploadPreviewLeft}>
                  <div className={styles.thumb} style={{ width: 46, height: 46 }}>
                    <img src={logoUrl} alt="โลโก้ร้าน" />
                  </div>
                  <div className={styles.uploadTextWrap}>
                    <strong>อัปโหลดโลโก้แล้ว</strong>
                    <span>แสดงบนหัวหน้าร้าน</span>
                  </div>
                </div>
                <div className={styles.uploadPreviewActions}>
                  <label className={styles.secondaryBtn} style={{ minHeight: 34, padding: "4px 10px", cursor: "pointer" }}>
                    เปลี่ยนรูป
                    <input
                      type="file"
                      accept="image/*"
                      className={styles.uploadInputHidden}
                      onChange={handleLogoChange}
                    />
                  </label>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    style={{ minHeight: 34, padding: "4px 10px" }}
                    onClick={() => setLogoUrl(null)}
                    aria-label="ลบโลโก้"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <label className={styles.uploadBox}>
                <div className={styles.uploadIconWrap}>
                  <ImagePlus size={18} />
                </div>
                <div className={styles.uploadTextWrap}>
                  <strong>คลิกเพื่อเลือกโลโก้ร้านค้า</strong>
                  <span>รองรับ JPG, PNG, WebP</span>
                </div>
                <input
                  id="shopLogo"
                  type="file"
                  accept="image/*"
                  className={styles.uploadInputHidden}
                  onChange={handleLogoChange}
                />
              </label>
            )}
          </div>

          <div className={styles.fieldFull}>
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={saving}
            >
              <Save size={16} />
              {saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
            </button>
          </div>
        </form>
      </section>

      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          <Download size={18} />
          สำรองข้อมูลและนำเข้าข้อมูล (JSON)
        </h3>
        <p className={styles.orderMeta}>
          ไฟล์สำรองประกอบด้วย ข้อมูลร้าน หมวดหมู่ สินค้า โต๊ะ
          และประวัติยอดขายจาก IndexedDB
        </p>

        <div className={styles.filterRow}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={handleExportBackup}
          >
            <Download size={16} />
            ดาวน์โหลดไฟล์สำรองข้อมูล (.json)
          </button>
        </div>

        <div
          style={{
            borderTop: "1px solid #E8DDD1",
            paddingTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div className={styles.filterRow}>
            <button
              type="button"
              className={`${styles.pill} ${
                importMode === "merge" ? styles.pillActive : ""
              }`}
              onClick={() => setImportMode("merge")}
            >
              ผสานเพิ่มกับข้อมูลเดิม
            </button>
            <button
              type="button"
              className={`${styles.pill} ${
                importMode === "replace" ? styles.pillActive : ""
              }`}
              onClick={() => setImportMode("replace")}
            >
              แทนที่ข้อมูลเดิมทั้งหมด
            </button>
          </div>

          <label
            className={styles.secondaryBtn}
            style={{ width: "fit-content", cursor: "pointer" }}
          >
            <Upload size={16} />
            {importing ? "กำลังนำเข้าข้อมูล..." : "เลือกไฟล์สำรองเพื่อนําเข้า"}
            <input
              type="file"
              accept="application/json"
              onChange={handleImportBackup}
              disabled={importing}
              style={{ display: "none" }}
            />
          </label>
        </div>
      </section>
    </>
  );
}
