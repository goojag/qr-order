import type {
  ActiveOrderDTO,
  DailySalesRecord,
  HistoryOrderRecord,
} from "@/types";

const DB_NAME = "qr_order_merchant_db";
const DB_VERSION = 1;
const STORE_HISTORY = "orderHistory";
const STORE_DAILY_SALES = "dailySales";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not supported in this browser"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        const historyStore = db.createObjectStore(STORE_HISTORY, {
          keyPath: "id",
        });
        historyStore.createIndex("shopId", "shopId", { unique: false });
        historyStore.createIndex("dateKey", "dateKey", { unique: false });
        historyStore.createIndex("completedAt", "completedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_DAILY_SALES)) {
        const salesStore = db.createObjectStore(STORE_DAILY_SALES, {
          keyPath: "key",
        });
        salesStore.createIndex("shopId", "shopId", { unique: false });
        salesStore.createIndex("dateKey", "dateKey", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export function toLocalDateKey(isoString: string): string {
  const d = new Date(isoString);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Strips customerName and any personal fields before saving to IndexedDB.
 * Resolves true only when the IndexedDB transaction commits cleanly.
 */
export async function saveCompletedOrderToIndexedDB(
  order: ActiveOrderDTO,
  finalStatus: "COMPLETED" | "CANCELLED" = "COMPLETED"
): Promise<HistoryOrderRecord> {
  const db = await openDB();
  const completedAt = order.completedAt || new Date().toISOString();
  const dateKey = toLocalDateKey(completedAt);

  // Strictly anonymized record — NO customerName, phone, or email
  const record: HistoryOrderRecord = {
    id: order.id,
    shopId: order.shopId,
    orderCode: order.orderCode,
    orderType: order.orderType,
    tableNumber: order.tableNumber,
    queueNumber: order.queueNumber,
    items: order.items.map((item) => ({
      productName: item.productName,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      note: item.note,
    })),
    totalAmount: order.totalAmount,
    status: finalStatus,
    createdAt: order.createdAt,
    completedAt,
    dateKey,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_HISTORY, STORE_DAILY_SALES], "readwrite");
    const historyStore = tx.objectStore(STORE_HISTORY);
    const salesStore = tx.objectStore(STORE_DAILY_SALES);

    const existingCheck = historyStore.get(record.id);
    existingCheck.onsuccess = () => {
      const alreadyExists = Boolean(existingCheck.result);
      historyStore.put(record);

      // Update daily sales summary only for new COMPLETED orders
      if (!alreadyExists && finalStatus === "COMPLETED") {
        const salesKey = `${record.shopId}_${dateKey}`;
        const getSales = salesStore.get(salesKey);
        getSales.onsuccess = () => {
          const prev = getSales.result as DailySalesRecord | undefined;
          const next: DailySalesRecord = {
            key: salesKey,
            shopId: record.shopId,
            dateKey,
            totalRevenue: (prev?.totalRevenue ?? 0) + record.totalAmount,
            orderCount: (prev?.orderCount ?? 0) + 1,
            dineInCount:
              (prev?.dineInCount ?? 0) + (record.orderType === "DINE_IN" ? 1 : 0),
            takeawayCount:
              (prev?.takeawayCount ?? 0) +
              (record.orderType === "TAKEAWAY" ? 1 : 0),
            updatedAt: new Date().toISOString(),
          };
          salesStore.put(next);
        };
      }
    };

    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("IndexedDB transaction failed"));
    };
  });
}

export async function getOrderHistoryByShop(
  shopId: string
): Promise<HistoryOrderRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HISTORY, "readonly");
    const index = tx.objectStore(STORE_HISTORY).index("shopId");
    const req = index.getAll(shopId);

    req.onsuccess = () => {
      const rows = (req.result as HistoryOrderRecord[]).sort(
        (a, b) =>
          new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
      );
      db.close();
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to read order history"));
    };
  });
}

export async function getDailySalesByShop(
  shopId: string
): Promise<DailySalesRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DAILY_SALES, "readonly");
    const index = tx.objectStore(STORE_DAILY_SALES).index("shopId");
    const req = index.getAll(shopId);

    req.onsuccess = () => {
      const rows = (req.result as DailySalesRecord[]).sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey)
      );
      db.close();
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Failed to read daily sales"));
    };
  });
}

export async function rebuildDailySalesForShop(shopId: string): Promise<void> {
  const history = await getOrderHistoryByShop(shopId);
  const db = await openDB();

  const buckets = new Map<string, DailySalesRecord>();
  for (const order of history) {
    if (order.status !== "COMPLETED") continue;
    const key = `${shopId}_${order.dateKey}`;
    const prev = buckets.get(key);
    buckets.set(key, {
      key,
      shopId,
      dateKey: order.dateKey,
      totalRevenue: (prev?.totalRevenue ?? 0) + order.totalAmount,
      orderCount: (prev?.orderCount ?? 0) + 1,
      dineInCount:
        (prev?.dineInCount ?? 0) + (order.orderType === "DINE_IN" ? 1 : 0),
      takeawayCount:
        (prev?.takeawayCount ?? 0) + (order.orderType === "TAKEAWAY" ? 1 : 0),
      updatedAt: new Date().toISOString(),
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DAILY_SALES, "readwrite");
    const store = tx.objectStore(STORE_DAILY_SALES);
    const index = store.index("shopId");
    const keyReq = index.getAllKeys(shopId);

    keyReq.onsuccess = () => {
      for (const k of keyReq.result) {
        store.delete(k);
      }
      for (const rec of buckets.values()) {
        store.put(rec);
      }
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to rebuild daily sales"));
    };
  });
}

export async function importShopHistoryToIndexedDB(
  shopId: string,
  records: HistoryOrderRecord[],
  mode: "merge" | "replace" = "merge"
): Promise<number> {
  const db = await openDB();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_HISTORY, "readwrite");
    const store = tx.objectStore(STORE_HISTORY);

    const writeAll = () => {
      for (const raw of records) {
        // Ensure strict anonymization and bind to target shopId
        const clean: HistoryOrderRecord = {
          id: raw.id || `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          shopId,
          orderCode: raw.orderCode,
          orderType: raw.orderType === "TAKEAWAY" ? "TAKEAWAY" : "DINE_IN",
          tableNumber: raw.tableNumber ?? null,
          queueNumber: raw.queueNumber ?? null,
          items: Array.isArray(raw.items) ? raw.items : [],
          totalAmount: Number(raw.totalAmount) || 0,
          status: raw.status === "CANCELLED" ? "CANCELLED" : "COMPLETED",
          createdAt: raw.createdAt || new Date().toISOString(),
          completedAt: raw.completedAt || new Date().toISOString(),
          dateKey: raw.dateKey || toLocalDateKey(raw.completedAt || new Date().toISOString()),
        };
        store.put(clean);
      }
    };

    if (mode === "replace") {
      const index = store.index("shopId");
      const keysReq = index.getAllKeys(shopId);
      keysReq.onsuccess = () => {
        for (const k of keysReq.result) {
          store.delete(k);
        }
        writeAll();
      };
    } else {
      writeAll();
    }

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to import order history"));
    };
  });

  await rebuildDailySalesForShop(shopId);
  return records.length;
}
