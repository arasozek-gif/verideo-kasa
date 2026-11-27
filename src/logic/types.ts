export type Product = {
  id: number;
  code: string | null; // barkod / QR; barkodsuz üründe null
  name: string;
  price: number; // kuruş
  stock: number;
  threshold: number; // uyarı sınırı
  quick: number; // 1 = kasada tuş
  uid?: string; // dükkân eşitlemesinde ortak kimlik
};

export type Sale = {
  id: number;
  created_at: string;
  total: number;
  item_count: number;
  uid?: string;
  device_name?: string; // satışı yapan telefonun adı (Kasa 1, Ahmet…)
};

export type SaleItem = {
  id: number;
  sale_id: number;
  product_id: number | null;
  code: string | null;
  name: string;
  unit_price: number;
  qty: number;
  line_total: number;
  stock_taken: number;
  product_uid?: string | null;
};

export type StockMove = {
  id: number;
  product_id: number | null;
  name: string;
  qty: number;
  created_at: string;
  uid?: string;
  product_uid?: string | null;
  device_name?: string;
};

export type CartLine = {
  productId: number;
  code: string | null;
  name: string;
  price: number;
  qty: number;
};

export const PRODUCT_LIMIT = 300;
