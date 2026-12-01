export type OrderMode = "DINE_IN" | "TAKEAWAY" | "BOTH";
export type OrderType = "DINE_IN" | "TAKEAWAY";
export type OrderStatus =
  | "PENDING"
  | "PREPARING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

export interface OwnerProfile {
  id: string;
  email: string;
  name: string;
}

export interface ShopSummary {
  id: string;
  ownerId: string;
  name: string;
  subtitle: string | null;
  code: string;
  logoUrl: string | null;
  orderMode: OrderMode;
  allowPreOrder: boolean;
  isOpen: boolean;
  queuePrefix: string;
  currentQueueNumber: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CategoryDTO {
  id: string;
  shopId: string;
  name: string;
  sortOrder: number;
}

export interface ProductDTO {
  id: string;
  shopId: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sortOrder: number;
}

export interface DiningTableDTO {
  id: string;
  shopId: string;
  tableNumber: string;
  label: string;
  isActive: boolean;
}

export interface ActiveOrderItemDTO {
  id: string;
  productId: string | null;
  productName: string;
  unitPrice: number;
  quantity: number;
  note: string | null;
}

export interface ActiveOrderDTO {
  id: string;
  shopId: string;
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
  archivedToLocal: boolean;
  customerEnded: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: ActiveOrderItemDTO[];
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  imageUrl: string | null;
  quantity: number;
  note: string;
}

/**
 * Anonymized order history stored strictly in IndexedDB.
 * NEVER includes customerName, phone, email, or personal info.
 */
export interface HistoryOrderRecord {
  id: string;
  shopId: string;
  orderCode: string;
  orderType: OrderType;
  tableNumber: string | null;
  queueNumber: string | null;
  items: {
    productName: string;
    unitPrice: number;
    quantity: number;
    note?: string | null;
  }[];
  totalAmount: number;
  status: "COMPLETED" | "CANCELLED";
  createdAt: string;
  completedAt: string;
  dateKey: string; // YYYY-MM-DD (local)
}

export interface DailySalesRecord {
  key: string; // `${shopId}_${dateKey}`
  shopId: string;
  dateKey: string;
  totalRevenue: number;
  orderCount: number;
  dineInCount: number;
  takeawayCount: number;
  updatedAt: string;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  shop: {
    name: string;
    subtitle: string | null;
    logoUrl: string | null;
    orderMode: OrderMode;
    allowPreOrder?: boolean;
    isOpen: boolean;
    queuePrefix: string;
  };
  categories: {
    name: string;
    sortOrder: number;
  }[];
  products: {
    name: string;
    description: string | null;
    price: number;
    imageUrl: string | null;
    isAvailable: boolean;
    sortOrder: number;
    categoryName: string | null;
  }[];
  tables: {
    tableNumber: string;
    label: string;
    isActive: boolean;
  }[];
  history: HistoryOrderRecord[];
}
