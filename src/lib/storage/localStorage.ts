import type { CartItem } from "@/types";

const CART_PREFIX = "qr_order_cart_";
const TRACKING_PREFIX = "qr_order_tracking_";
const PREFS_KEY = "qr_order_display_prefs";

export interface DisplayPrefs {
  soundEnabled: boolean;
  merchantTab: string;
  orderTypeFilter: "ALL" | "DINE_IN" | "TAKEAWAY";
  lastShopId?: string;
}

const DEFAULT_PREFS: DisplayPrefs = {
  soundEnabled: true,
  merchantTab: "orders",
  orderTypeFilter: "ALL",
};

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getCart(shopCode: string, scope = "default"): CartItem[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(`${CART_PREFIX}${shopCode}_${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(shopCode: string, items: CartItem[], scope = "default"): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(
      `${CART_PREFIX}${shopCode}_${scope}`,
      JSON.stringify(items)
    );
  } catch {
    // ignore quota errors
  }
}

export function clearCart(shopCode: string, scope = "default"): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(`${CART_PREFIX}${shopCode}_${scope}`);
  } catch {
    // ignore
  }
}

export interface TrackedOrderRef {
  orderId: string;
  orderCode: string;
  orderType: "DINE_IN" | "TAKEAWAY";
  tableNumber?: string | null;
  queueNumber?: string | null;
  createdAt: string;
}

export function getTrackedOrders(shopCode: string): TrackedOrderRef[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(`${TRACKING_PREFIX}${shopCode}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addTrackedOrder(shopCode: string, ref: TrackedOrderRef): void {
  if (!isBrowser()) return;
  try {
    const existing = getTrackedOrders(shopCode).filter(
      (item) => item.orderId !== ref.orderId
    );
    const updated = [ref, ...existing].slice(0, 10);
    window.localStorage.setItem(
      `${TRACKING_PREFIX}${shopCode}`,
      JSON.stringify(updated)
    );
  } catch {
    // ignore
  }
}

export function removeTrackedOrder(shopCode: string, orderId: string): void {
  if (!isBrowser()) return;
  try {
    const existing = getTrackedOrders(shopCode).filter(
      (item) => item.orderId !== orderId
    );
    window.localStorage.setItem(
      `${TRACKING_PREFIX}${shopCode}`,
      JSON.stringify(existing)
    );
  } catch {
    // ignore
  }
}

export function getDisplayPrefs(): DisplayPrefs {
  if (!isBrowser()) return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveDisplayPrefs(partial: Partial<DisplayPrefs>): DisplayPrefs {
  const next = { ...getDisplayPrefs(), ...partial };
  if (isBrowser()) {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
