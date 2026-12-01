"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Armchair,
  Banknote,
  Clock,
  Minus,
  Plus,
  QrCode,
  ScanLine,
  Search,
  ShoppingBag,
  Utensils,
  X,
} from "lucide-react";
import type { CartItem } from "@/types";
import {
  addTrackedOrder,
  clearCart,
  getCart,
  getTrackedOrders,
  saveCart,
  type TrackedOrderRef,
} from "@/lib/storage/localStorage";
import { formatBaht } from "@/lib/image";
import QrScannerModal from "@/components/QrScannerModal";
import styles from "./storefront.module.scss";

interface PublicShop {
  id: string;
  name: string;
  subtitle: string | null;
  code: string;
  logoUrl: string | null;
  isOpen: boolean;
  categories: { id: string; name: string; sortOrder: number }[];
  products: {
    id: string;
    categoryId: string | null;
    name: string;
    description: string | null;
    price: number;
    imageUrl: string | null;
    isAvailable: boolean;
    sortOrder: number;
  }[];
  tables: { id: string; tableNumber: string; label: string }[];
}

export default function CustomerStorefrontPage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const shopCode = String(params.code || "").toUpperCase();
  const queryTable = (searchParams.get("table") || "").trim();

  const [shop, setShop] = useState<PublicShop | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderNote, setOrderNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [trackedOrders, setTrackedOrders] = useState<TrackedOrderRef[]>([]);

  const cartScope = `table_${queryTable || "none"}`;

  useEffect(() => {
    let mounted = true;
    async function fetchShop() {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(
          `/api/public/shops/${encodeURIComponent(shopCode)}`
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "ไม่พบร้านค้า");
        }
        if (!mounted) return;
        const s: PublicShop = data.shop;
        setShop(s);
        setTrackedOrders(getTrackedOrders(s.code));
      } catch (err) {
        if (mounted) {
          setLoadError(
            err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลร้านค้าได้"
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    if (shopCode) fetchShop();
    return () => {
      mounted = false;
    };
  }, [shopCode]);

  useEffect(() => {
    if (!shop || !queryTable) return;
    setCart(getCart(shop.code, cartScope));
  }, [shop, cartScope, queryTable]);

  const currentTableObj = useMemo(
    () => shop?.tables.find((t) => t.tableNumber === queryTable) || null,
    [shop, queryTable]
  );

  const handleScanResult = (decoded: string) => {
    setScannerOpen(false);
    try {
      const parsed = new URL(decoded.trim());
      if (parsed.pathname.startsWith("/s/")) {
        router.push(`${parsed.pathname}${parsed.search}`);
        return;
      }
    } catch {
      // ignore non-URL QR
    }
  };

  const updateCart = (next: CartItem[]) => {
    setCart(next);
    if (shop) saveCart(shop.code, next, cartScope);
  };

  const addToCart = (product: PublicShop["products"][number]) => {
    if (!shop?.isOpen || !product.isAvailable) return;
    const existing = cart.find((c) => c.productId === product.id);
    if (existing) {
      updateCart(
        cart.map((c) =>
          c.productId === product.id ? { ...c, quantity: c.quantity + 1 } : c
        )
      );
    } else {
      updateCart([
        ...cart,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          imageUrl: product.imageUrl,
          quantity: 1,
          note: "",
        },
      ]);
    }
  };

  const changeQty = (productId: string, delta: number) => {
    const next = cart
      .map((c) =>
        c.productId === productId ? { ...c, quantity: c.quantity + delta } : c
      )
      .filter((c) => c.quantity > 0);
    updateCart(next);
  };

  const updateItemNote = (productId: string, note: string) => {
    updateCart(
      cart.map((c) => (c.productId === productId ? { ...c, note } : c))
    );
  };

  const filteredProducts = useMemo(() => {
    if (!shop) return [];
    const q = search.trim().toLowerCase();
    return shop.products.filter((p) => {
      if (selectedCategory !== "ALL" && p.categoryId !== selectedCategory) {
        return false;
      }
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchDesc = (p.description || "").toLowerCase().includes(q);
        return matchName || matchDesc;
      }
      return true;
    });
  }, [shop, search, selectedCategory]);

  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );
  const totalAmount = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const handleSubmitOrder = async () => {
    if (!shop || !currentTableObj || cart.length === 0) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await fetch(
        `/api/public/shops/${encodeURIComponent(shop.code)}/orders`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderType: "DINE_IN",
            tableNumber: currentTableObj.tableNumber,
            note: orderNote.trim() || null,
            items: cart.map((c) => ({
              productId: c.productId,
              quantity: c.quantity,
              note: c.note.trim() || null,
            })),
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถส่งออเดอร์ได้");
      }

      clearCart(shop.code, cartScope);
      setCart([]);
      setCartOpen(false);

      addTrackedOrder(shop.code, {
        orderId: data.order.id,
        orderCode: data.order.orderCode,
        orderType: "DINE_IN",
        tableNumber: data.order.tableNumber,
        createdAt: data.order.createdAt,
      });

      router.push(`/s/${shop.code}/order/${data.order.id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาด กรุณาลองใหม่"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.centerBox}>
          <p>กำลังโหลดเมนูร้านค้า...</p>
        </div>
      </main>
    );
  }

  if (loadError || !shop) {
    return (
      <main className={styles.page}>
        <div className={styles.centerBox}>
          <AlertCircle size={36} color="#79513A" />
          <h2>{loadError || "ไม่พบร้านค้า"}</h2>
          <p>กรุณาสแกน QR Code ประจำโต๊ะใหม่อีกครั้ง</p>
        </div>
      </main>
    );
  }

  // Require valid table QR scan before ordering
  if (!queryTable || !currentTableObj) {
    return (
      <main className={styles.page}>
        <div className={styles.centerBox}>
          <div className={styles.logoBox} style={{ width: 64, height: 64 }}>
            {shop.logoUrl ? (
              <img src={shop.logoUrl} alt={shop.name} />
            ) : (
              <QrCode size={30} />
            )}
          </div>
          <h1 className={styles.shopName}>{shop.name}</h1>
          <p style={{ maxWidth: 340 }}>
            {queryTable
              ? `ไม่พบโต๊ะ "${queryTable}" ในระบบ กรุณาสแกน QR Code ประจำโต๊ะใหม่อีกครั้ง`
              : "กรุณาสแกน QR Code ประจำโต๊ะเพื่อเข้าสู่หน้าสั่งอาหาร"}
          </p>
          <button
            type="button"
            className={styles.submitBtn}
            style={{ maxWidth: 260 }}
            onClick={() => setScannerOpen(true)}
          >
            <ScanLine size={18} />
            สแกน QR Code ประจำโต๊ะ
          </button>
        </div>

        {scannerOpen && (
          <QrScannerModal
            onScan={handleScanResult}
            onClose={() => setScannerOpen(false)}
          />
        )}
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        {/* Top Shop Header */}
        <header className={styles.header}>
          <div className={styles.shopIdentity}>
            <div className={styles.logoBox}>
              {shop.logoUrl ? (
                <img src={shop.logoUrl} alt={shop.name} />
              ) : (
                <Utensils size={22} />
              )}
            </div>
            <div>
              <h1 className={styles.shopName}>{shop.name}</h1>
              {shop.subtitle && (
                <p className={styles.shopSubtitle}>{shop.subtitle}</p>
              )}
            </div>
          </div>

          <div className={styles.headerActions}>
            {trackedOrders.length > 0 && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() =>
                  router.push(`/s/${shop.code}/order/${trackedOrders[0].orderId}`)
                }
                title="ติดตามออเดอร์ล่าสุด"
              >
                <Clock size={20} />
              </button>
            )}
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setCartOpen(true)}
              aria-label="เปิดตะกร้าสินค้า"
            >
              <ShoppingBag size={20} />
              {totalItems > 0 && (
                <span className={styles.badgeCount}>{totalItems}</span>
              )}
            </button>
          </div>
        </header>

        {/* Status Pill Bar */}
        <div className={styles.statusBar}>
          <div className={styles.statusLeft}>
            <Armchair size={18} />
            <span>{currentTableObj.label}</span>
          </div>
          <span
            className={shop.isOpen ? styles.statusOpen : styles.statusClosed}
          >
            {shop.isOpen ? "เปิดให้บริการ" : "ปิดให้บริการชั่วคราว"}
          </span>
        </div>

        {/* Active tracked order quick jump */}
        {trackedOrders.length > 0 && (
          <div className={styles.trackedBanner}>
            <div className={styles.trackedBannerLeft}>
              <Clock size={16} />
              <span>
                ออเดอร์ล่าสุด:{" "}
                {trackedOrders[0].tableNumber
                  ? `โต๊ะ ${trackedOrders[0].tableNumber}`
                  : trackedOrders[0].orderCode}
              </span>
            </div>
            <button
              type="button"
              className={styles.trackedBannerLink}
              onClick={() =>
                router.push(`/s/${shop.code}/order/${trackedOrders[0].orderId}`)
              }
            >
              ติดตามสถานะ
            </button>
          </div>
        )}

        {!shop.isOpen && (
          <div className={styles.closedBanner}>
            <AlertCircle size={18} />
            ขณะนี้ร้านปิดให้บริการชั่วคราว ไม่สามารถส่งออเดอร์ได้
          </div>
        )}

        {/* Greeting */}
        <h2 className={styles.greeting}>วันนี้ทานอะไรดี?</h2>

        {/* Search */}
        <div className={styles.searchWrap}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="ค้นหาเมนูอาหาร"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Category Pills */}
        <div className={styles.categoryRow} role="tablist">
          <button
            type="button"
            className={`${styles.catPill} ${
              selectedCategory === "ALL" ? styles.catPillActive : ""
            }`}
            onClick={() => setSelectedCategory("ALL")}
          >
            ทั้งหมด
          </button>
          {shop.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`${styles.catPill} ${
                selectedCategory === cat.id ? styles.catPillActive : ""
              }`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Product List */}
        {filteredProducts.length === 0 ? (
          <div className={styles.emptyState}>ไม่พบรายการสินค้าที่ค้นหา</div>
        ) : (
          <div className={styles.productGrid}>
            {filteredProducts.map((product) => {
              const inCart = cart.find((c) => c.productId === product.id);
              return (
                <article
                  key={product.id}
                  className={`${styles.productCard} ${
                    !product.isAvailable ? styles.productUnavailable : ""
                  }`}
                >
                  <div className={styles.productThumb}>
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} />
                    ) : (
                      <Utensils size={24} />
                    )}
                  </div>
                  <div className={styles.productInfo}>
                    <h3 className={styles.productName}>{product.name}</h3>
                    {product.description && (
                      <p className={styles.productDesc}>{product.description}</p>
                    )}
                    <div className={styles.productPrice}>
                      {formatBaht(product.price)}
                    </div>
                    {!product.isAvailable && (
                      <span className={styles.soldOutTag}>หมดชั่วคราว</span>
                    )}
                  </div>

                  {inCart ? (
                    <div className={styles.qtyStepper}>
                      <button
                        type="button"
                        className={styles.qtyBtn}
                        onClick={() => changeQty(product.id, -1)}
                        aria-label="ลดจำนวน"
                      >
                        <Minus size={14} />
                      </button>
                      <span className={styles.qtyVal}>{inCart.quantity}</span>
                      <button
                        type="button"
                        className={styles.qtyBtn}
                        onClick={() => changeQty(product.id, 1)}
                        disabled={!shop.isOpen || !product.isAvailable}
                        aria-label="เพิ่มจำนวน"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={styles.addCircleBtn}
                      onClick={() => addToCart(product)}
                      disabled={!shop.isOpen || !product.isAvailable}
                      aria-label={`เพิ่ม ${product.name}`}
                    >
                      <Plus size={18} />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Floating Cart Bar */}
      {totalItems > 0 && (
        <div className={styles.cartBarWrap}>
          <button
            type="button"
            className={styles.cartBarBtn}
            onClick={() => setCartOpen(true)}
          >
            <span className={styles.cartBarLeft}>
              <span className={styles.cartBarCount}>{totalItems}</span>
              <span>ดูตะกร้าสินค้า</span>
            </span>
            <span>{formatBaht(totalAmount)}</span>
          </button>
        </div>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div
          className={styles.drawerOverlay}
          onClick={(e) => {
            if (e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          <div className={styles.drawer} role="dialog" aria-modal="true">
            <div className={styles.drawerHeader}>
              <h2>
                <ShoppingBag size={18} />
                ตะกร้าสินค้า ({currentTableObj.label})
              </h2>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setCartOpen(false)}
                aria-label="ปิดตะกร้า"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.drawerBody}>
              {cart.length === 0 ? (
                <div className={styles.emptyState}>ยังไม่มีสินค้าในตะกร้า</div>
              ) : (
                <>
                  {cart.map((item) => (
                    <div key={item.productId} className={styles.cartItem}>
                      <div className={styles.cartItemTop}>
                        <div>
                          <div className={styles.cartItemName}>{item.name}</div>
                          <div className={styles.cartItemPrice}>
                            {formatBaht(item.price)} × {item.quantity} ={" "}
                            {formatBaht(item.price * item.quantity)}
                          </div>
                        </div>
                        <div className={styles.qtyStepper}>
                          <button
                            type="button"
                            className={styles.qtyBtn}
                            onClick={() => changeQty(item.productId, -1)}
                          >
                            <Minus size={14} />
                          </button>
                          <span className={styles.qtyVal}>{item.quantity}</span>
                          <button
                            type="button"
                            className={styles.qtyBtn}
                            onClick={() => changeQty(item.productId, 1)}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        className={styles.itemNoteInput}
                        placeholder="หมายเหตุรายการนี้ (เช่น ไม่เผ็ด, ไม่ใส่ผัก)"
                        value={item.note}
                        onChange={(e) =>
                          updateItemNote(item.productId, e.target.value)
                        }
                      />
                    </div>
                  ))}

                  <div className={styles.fieldGroup}>
                    <label htmlFor="orderNote">หมายเหตุถึงร้านค้า</label>
                    <textarea
                      id="orderNote"
                      rows={2}
                      className={styles.textarea}
                      placeholder="เช่น ขอช้อนส้อมเพิ่ม, แยกน้ำแข็ง"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      maxLength={200}
                    />
                  </div>

                  <div className={styles.payNotice}>
                    <Banknote size={18} />
                    <span>ชำระเงินกับร้านค้าโดยตรงที่หน้าร้าน</span>
                  </div>

                  {submitError && (
                    <div className={styles.errorBox}>{submitError}</div>
                  )}
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className={styles.drawerFooter}>
                <div className={styles.totalRow}>
                  <span>ยอดรวมทั้งสิ้น</span>
                  <span>{formatBaht(totalAmount)}</span>
                </div>
                <button
                  type="button"
                  className={styles.submitBtn}
                  onClick={handleSubmitOrder}
                  disabled={submitting || !shop.isOpen}
                >
                  {submitting
                    ? "กำลังส่งออเดอร์..."
                    : `ยืนยันออเดอร์ (${currentTableObj.label})`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
