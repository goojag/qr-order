"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  ClipboardList,
  ExternalLink,
  History,
  LogOut,
  Plus,
  Power,
  QrCode,
  Settings,
  Store,
  Utensils,
} from "lucide-react";
import type {
  CategoryDTO,
  DiningTableDTO,
  OwnerProfile,
  ProductDTO,
  ShopSummary,
} from "@/types";
import { getDisplayPrefs, saveDisplayPrefs } from "@/lib/storage/localStorage";
import OrdersPanel from "@/components/merchant/OrdersPanel";
import MenuPanel from "@/components/merchant/MenuPanel";
import QrTablesPanel from "@/components/merchant/QrTablesPanel";
import HistoryPanel from "@/components/merchant/HistoryPanel";
import SettingsBackupPanel from "@/components/merchant/SettingsBackupPanel";
import styles from "@/components/merchant/merchant.module.scss";

interface FullShop extends ShopSummary {
  categories: CategoryDTO[];
  products: ProductDTO[];
  tables: DiningTableDTO[];
}

type TabKey = "orders" | "menu" | "qr" | "history" | "settings";

export default function MerchantDashboardPage() {
  const router = useRouter();
  const [owner, setOwner] = useState<OwnerProfile | null>(null);
  const [shops, setShops] = useState<ShopSummary[]>([]);
  const [activeShopId, setActiveShopId] = useState<string>("");
  const [shopDetail, setShopDetail] = useState<FullShop | null>(null);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<TabKey>("orders");
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Create new shop form state
  const [showCreateShop, setShowCreateShop] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newCode, setNewCode] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const prefs = getDisplayPrefs();
    setSoundEnabled(prefs.soundEnabled);
    if (
      ["orders", "menu", "qr", "history", "settings"].includes(prefs.merchantTab)
    ) {
      setTab(prefs.merchantTab as TabKey);
    }
  }, []);

  const loadAccount = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/merchant/login");
        return;
      }
      const data = await res.json();
      setOwner(data.owner);
      const list: ShopSummary[] = data.shops || [];
      setShops(list);

      if (list.length > 0) {
        const prefs = getDisplayPrefs();
        const preferred = list.find((s) => s.id === prefs.lastShopId);
        setActiveShopId((prev) =>
          prev && list.some((s) => s.id === prev)
            ? prev
            : preferred?.id || list[0].id
        );
      } else {
        setShowCreateShop(true);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const loadShopDetail = useCallback(async (shopId: string) => {
    if (!shopId) return;
    const res = await fetch(`/api/merchant/shops/${shopId}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setShopDetail(data.shop);
    }
  }, []);

  useEffect(() => {
    if (activeShopId) {
      saveDisplayPrefs({ lastShopId: activeShopId });
      loadShopDetail(activeShopId);
    }
  }, [activeShopId, loadShopDetail]);

  const handleCreateShop = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/merchant/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          subtitle: newSubtitle.trim() || null,
          code: newCode.trim() || undefined,
          orderMode: "DINE_IN",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "สร้างร้านค้าไม่สำเร็จ");
      setNewName("");
      setNewSubtitle("");
      setNewCode("");
      setShowCreateShop(false);
      await loadAccount();
      setActiveShopId(data.shop.id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleOpen = async () => {
    if (!shopDetail) return;
    await fetch(`/api/merchant/shops/${shopDetail.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isOpen: !shopDetail.isOpen }),
    });
    await loadShopDetail(shopDetail.id);
    await loadAccount();
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    saveDisplayPrefs({ soundEnabled: next });
  };

  const handleSwitchTab = (next: TabKey) => {
    setTab(next);
    saveDisplayPrefs({ merchantTab: next });
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  };

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyBox}>กำลังโหลดแดชบอร์ดร้านค้า...</div>
        </div>
      </main>
    );
  }

  return (
    <div className={styles.page}>
      <header className={`${styles.topNav} no-print`}>
        <div className={styles.topNavInner}>
          <div className={styles.shopSwitcher}>
            <div className={styles.logoSmall}>
              {shopDetail?.logoUrl ? (
                <img src={shopDetail.logoUrl} alt={shopDetail.name} />
              ) : (
                <Store size={18} />
              )}
            </div>
            {shops.length > 0 ? (
              <select
                className={styles.shopSelect}
                value={activeShopId}
                onChange={(e) => {
                  setActiveShopId(e.target.value);
                  setShowCreateShop(false);
                }}
                aria-label="เลือกร้านค้า"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            ) : (
              <strong>{owner?.name || "ร้านค้าของฉัน"}</strong>
            )}

            <button
              type="button"
              className={styles.iconActionBtn}
              onClick={() => setShowCreateShop((v) => !v)}
              title="สร้างร้านใหม่"
            >
              <Plus size={15} />
              ร้านใหม่
            </button>
          </div>

          <div className={styles.topActions}>
            {shopDetail && (
              <>
                <button
                  type="button"
                  className={`${styles.toggleOpenBtn} ${
                    shopDetail.isOpen ? styles.isOpen : styles.isClosed
                  }`}
                  onClick={handleToggleOpen}
                >
                  <Power size={14} />
                  {shopDetail.isOpen ? "ร้านเปิดอยู่" : "ร้านปิดอยู่"}
                </button>

                <button
                  type="button"
                  className={styles.iconActionBtn}
                  onClick={handleToggleSound}
                  title="เปิด/ปิดเสียงแจ้งเตือนออเดอร์"
                >
                  {soundEnabled ? <Bell size={15} /> : <BellOff size={15} />}
                  {soundEnabled ? "เสียงเปิด" : "ปิดเสียง"}
                </button>

                {shopDetail.tables.length > 0 && (
                  <Link
                    href={`/s/${shopDetail.code}?table=${encodeURIComponent(shopDetail.tables[0].tableNumber)}`}
                    target="_blank"
                    className={styles.iconActionBtn}
                  >
                    <ExternalLink size={15} />
                    ทดสอบหน้าร้าน
                  </Link>
                )}
              </>
            )}

            <button
              type="button"
              className={styles.iconActionBtn}
              onClick={handleLogout}
            >
              <LogOut size={15} />
              ออก
            </button>
          </div>
        </div>

        {shopDetail && !showCreateShop && (
          <nav className={styles.tabBar} aria-label="เมนูจัดการร้าน">
            <button
              type="button"
              className={`${styles.tabBtn} ${
                tab === "orders" ? styles.tabBtnActive : ""
              }`}
              onClick={() => handleSwitchTab("orders")}
            >
              <ClipboardList size={16} />
              รับออเดอร์
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                tab === "menu" ? styles.tabBtnActive : ""
              }`}
              onClick={() => handleSwitchTab("menu")}
            >
              <Utensils size={16} />
              เมนูและหมวดหมู่
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                tab === "qr" ? styles.tabBtnActive : ""
              }`}
              onClick={() => handleSwitchTab("qr")}
            >
              <QrCode size={16} />
              โต๊ะและ QR Code
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                tab === "history" ? styles.tabBtnActive : ""
              }`}
              onClick={() => handleSwitchTab("history")}
            >
              <History size={16} />
              ประวัติและยอดขาย
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                tab === "settings" ? styles.tabBtnActive : ""
              }`}
              onClick={() => handleSwitchTab("settings")}
            >
              <Settings size={16} />
              ตั้งค่า &amp; สำรองข้อมูล
            </button>
          </nav>
        )}
      </header>

      <main className={styles.container}>
        {showCreateShop || !shopDetail ? (
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>
              <Store size={20} />
              สร้างร้านค้าใหม่
            </h2>
            {createError && (
              <div className={styles.alertError}>{createError}</div>
            )}
            <form className={styles.formGrid} onSubmit={handleCreateShop}>
              <div className={styles.field}>
                <label htmlFor="newShopName">ชื่อร้านค้า *</label>
                <input
                  id="newShopName"
                  type="text"
                  required
                  placeholder="เช่น Good Food"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="newShopSub">คำอธิบายสั้นๆ</label>
                <input
                  id="newShopSub"
                  type="text"
                  placeholder="เช่น Food & Drink"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="newShopCode">
                  รหัสร้าน (ไม่บังคับ ระบบสุ่มให้ได้)
                </label>
                <input
                  id="newShopCode"
                  type="text"
                  placeholder="เช่น GOODFOOD"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                />
              </div>
              <div className={styles.fieldFull} style={{ display: "flex", gap: 8 }}>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={creating}
                >
                  {creating ? "กำลังสร้างร้าน..." : "สร้างร้านค้า"}
                </button>
                {shops.length > 0 && (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => setShowCreateShop(false)}
                  >
                    ยกเลิก
                  </button>
                )}
              </div>
            </form>
          </section>
        ) : (
          <>
            {tab === "orders" && (
              <OrdersPanel
                shopId={shopDetail.id}
                soundEnabled={soundEnabled}
              />
            )}
            {tab === "menu" && (
              <MenuPanel
                shopId={shopDetail.id}
                categories={shopDetail.categories}
                products={shopDetail.products}
                onRefresh={() => loadShopDetail(shopDetail.id)}
              />
            )}
            {tab === "qr" && (
              <QrTablesPanel
                shop={shopDetail}
                tables={shopDetail.tables}
                onRefresh={() => loadShopDetail(shopDetail.id)}
              />
            )}
            {tab === "history" && <HistoryPanel shopId={shopDetail.id} />}
            {tab === "settings" && (
              <SettingsBackupPanel
                key={shopDetail.id + shopDetail.updatedAt}
                shop={shopDetail}
                categories={shopDetail.categories}
                products={shopDetail.products}
                tables={shopDetail.tables}
                onRefresh={async () => {
                  await loadShopDetail(shopDetail.id);
                  await loadAccount();
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
