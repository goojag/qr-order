"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import {
  ImagePlus,
  Pencil,
  Plus,
  Tag,
  Trash2,
  Utensils,
} from "lucide-react";
import type { CategoryDTO, ProductDTO } from "@/types";
import { compressImageFile, formatBaht } from "@/lib/image";
import styles from "./merchant.module.scss";

interface MenuPanelProps {
  shopId: string;
  categories: CategoryDTO[];
  products: ProductDTO[];
  onRefresh: () => Promise<void>;
}

export default function MenuPanel({
  shopId,
  categories,
  products,
  onRefresh,
}: MenuPanelProps) {
  // Category form
  const [catName, setCatName] = useState("");
  const [catBusy, setCatBusy] = useState(false);

  // Product form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodCategory, setProdCategory] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodImage, setProdImage] = useState<string | null>(null);
  const [prodAvailable, setProdAvailable] = useState(true);
  const [prodBusy, setProdBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetProductForm = () => {
    setEditingId(null);
    setProdName("");
    setProdPrice("");
    setProdCategory("");
    setProdDesc("");
    setProdImage(null);
    setProdAvailable(true);
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/merchant/shops/${shopId}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          sortOrder: categories.length,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "เพิ่มหมวดหมู่ไม่สำเร็จ");
      }
      setCatName("");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setCatBusy(false);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (!confirm("ต้องการลบหมวดหมู่นี้ใช่หรือไม่?")) return;
    await fetch(`/api/merchant/shops/${shopId}/categories/${categoryId}`, {
      method: "DELETE",
    });
    await onRefresh();
  };

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 560, 0.8);
      setProdImage(dataUrl);
    } catch {
      setError("ไม่สามารถอัปโหลดรูปภาพได้");
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setProdBusy(true);
    try {
      const url = editingId
        ? `/api/merchant/shops/${shopId}/products/${editingId}`
        : `/api/merchant/shops/${shopId}/products`;
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: prodName.trim(),
          price: Number(prodPrice),
          categoryId: prodCategory || null,
          description: prodDesc.trim() || null,
          imageUrl: prodImage,
          isAvailable: prodAvailable,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "บันทึกสินค้าไม่สำเร็จ");
      }
      setMessage(editingId ? "แก้ไขสินค้าเรียบร้อย" : "เพิ่มสินค้าเรียบร้อย");
      resetProductForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setProdBusy(false);
    }
  };

  const startEdit = (p: ProductDTO) => {
    setEditingId(p.id);
    setProdName(p.name);
    setProdPrice(String(p.price));
    setProdCategory(p.categoryId || "");
    setProdDesc(p.description || "");
    setProdImage(p.imageUrl);
    setProdAvailable(p.isAvailable);
    setMessage(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleAvailability = async (p: ProductDTO) => {
    await fetch(`/api/merchant/shops/${shopId}/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !p.isAvailable }),
    });
    await onRefresh();
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm("ต้องการลบสินค้านี้ใช่หรือไม่?")) return;
    await fetch(`/api/merchant/shops/${shopId}/products/${productId}`, {
      method: "DELETE",
    });
    if (editingId === productId) resetProductForm();
    await onRefresh();
  };

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <>
      <div className={styles.panelHeader}>
        <h2>จัดการเมนูและหมวดหมู่</h2>
      </div>

      {message && <div className={styles.alertSuccess}>{message}</div>}
      {error && <div className={styles.alertError}>{error}</div>}

      {/* Categories Card */}
      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          <Tag size={18} />
          หมวดหมู่สินค้า ({categories.length})
        </h3>
        <form className={styles.inlineForm} onSubmit={handleAddCategory}>
          <input
            type="text"
            placeholder="ชื่อหมวดหมู่ เช่น อาหารจานเดียว, เครื่องดื่ม, ของหวาน"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
          <button type="submit" className={styles.primaryBtn} disabled={catBusy}>
            <Plus size={16} />
            เพิ่มหมวดหมู่
          </button>
        </form>

        {categories.length > 0 && (
          <div className={styles.chipList}>
            {categories.map((cat) => (
              <span key={cat.id} className={styles.chip}>
                {cat.name}
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  aria-label={`ลบหมวดหมู่ ${cat.name}`}
                  style={{ color: "#A2392B", display: "inline-flex" }}
                >
                  <Trash2 size={14} />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Product Form Card */}
      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          <Utensils size={18} />
          {editingId ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
        </h3>

        <form className={styles.formGrid} onSubmit={handleSaveProduct}>
          <div className={styles.field}>
            <label htmlFor="prodName">ชื่อสินค้า *</label>
            <input
              id="prodName"
              type="text"
              required
              placeholder="เช่น ข้าวกะเพราหมูสับ"
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="prodPrice">ราคา (บาท) *</label>
            <input
              id="prodPrice"
              type="number"
              min="0"
              step="0.5"
              required
              placeholder="60"
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="prodCategory">หมวดหมู่</label>
            <select
              id="prodCategory"
              value={prodCategory}
              onChange={(e) => setProdCategory(e.target.value)}
            >
              <option value="">ไม่ระบุหมวดหมู่</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label>รูปภาพสินค้า</label>
            {prodImage ? (
              <div className={styles.uploadPreviewCard}>
                <div className={styles.uploadPreviewLeft}>
                  <div className={styles.thumb} style={{ width: 46, height: 46 }}>
                    <img src={prodImage} alt="ตัวอย่างสินค้า" />
                  </div>
                  <div className={styles.uploadTextWrap}>
                    <strong>เลือกรูปภาพแล้ว</strong>
                    <span>พร้อมแสดงบนหน้าร้าน</span>
                  </div>
                </div>
                <div className={styles.uploadPreviewActions}>
                  <label className={styles.secondaryBtn} style={{ minHeight: 34, padding: "4px 10px", cursor: "pointer" }}>
                    เปลี่ยนรูป
                    <input
                      type="file"
                      accept="image/*"
                      className={styles.uploadInputHidden}
                      onChange={handleImageChange}
                    />
                  </label>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    style={{ minHeight: 34, padding: "4px 10px" }}
                    onClick={() => setProdImage(null)}
                    aria-label="ลบรูปภาพ"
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
                  <strong>คลิกเพื่อเลือกรูปภาพสินค้า</strong>
                  <span>รองรับ JPG, PNG, WebP</span>
                </div>
                <input
                  id="prodImage"
                  type="file"
                  accept="image/*"
                  className={styles.uploadInputHidden}
                  onChange={handleImageChange}
                />
              </label>
            )}
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="prodDesc">รายละเอียดสั้นๆ (ไม่บังคับ)</label>
            <input
              id="prodDesc"
              type="text"
              placeholder="เช่น ไข่ดาวเยิ้มๆ เสิร์ฟพร้อมข้าวหอมมะลิ"
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
            />
          </div>

          <div
            className={styles.fieldFull}
            style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
          >
            <button type="submit" className={styles.primaryBtn} disabled={prodBusy}>
              <ImagePlus size={16} />
              {prodBusy
                ? "กำลังบันทึก..."
                : editingId
                  ? "บันทึกการแก้ไข"
                  : "เพิ่มสินค้า"}
            </button>
            {editingId && (
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={resetProductForm}
              >
                ยกเลิกการแก้ไข
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Product List */}
      <section className={styles.card}>
        <h3 className={styles.cardTitle}>
          รายการสินค้าทั้งหมด ({products.length})
        </h3>
        {products.length === 0 ? (
          <p className={styles.orderMeta}>ยังไม่มีสินค้า กรุณาเพิ่มสินค้าด้านบน</p>
        ) : (
          <div className={styles.productList}>
            {products.map((p) => (
              <div key={p.id} className={styles.productRow}>
                <div className={styles.thumb}>
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} />
                  ) : (
                    <Utensils size={20} />
                  )}
                </div>
                <div className={styles.productRowInfo}>
                  <strong>{p.name}</strong>
                  <div className={styles.orderMeta}>
                    {formatBaht(p.price)}
                    {p.categoryId && catMap.get(p.categoryId)
                      ? ` • ${catMap.get(p.categoryId)}`
                      : ""}
                  </div>
                </div>
                <div className={styles.productRowActions}>
                  <button
                    type="button"
                    className={`${styles.toggleOpenBtn} ${
                      p.isAvailable ? styles.isOpen : styles.isClosed
                    }`}
                    onClick={() => toggleAvailability(p)}
                  >
                    {p.isAvailable ? "พร้อมขาย" : "หมด"}
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => startEdit(p)}
                    aria-label="แก้ไข"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    onClick={() => handleDeleteProduct(p.id)}
                    aria-label="ลบ"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
