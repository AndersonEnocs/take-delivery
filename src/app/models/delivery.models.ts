export interface CatalogProductInfo {
  id: string;
  name: string;
  barcode: string;
  priceUsd: number;
  priceVes?: number | null;
  saleType: string;
  measurementUnit: string;
  imageUrl?: string | null;
}

export interface CatalogStockItem {
  id: string;
  quantity: number;
  reserved: number;
  lastRestock: string;
  lowStockAlert: boolean;
  product: CatalogProductInfo;
}

export interface CatalogApiResponse {
  statusCode: number;
  message: string;
  data: CatalogStockItem[];
}

export interface CartItem {
  stockItemId: string;
  productId: string;
  name: string;
  barcode: string;
  priceUsd: number;
  priceVes?: number | null;
  unit: string;
  quantity: number;
  maxAvailable: number;
}

export interface CreateDeliveryOrderPayload {
  branchId: string;
  cedula: number;
  name: string;
  phone: string;
  deliveryAddress: string;
  locationUrl: string;
  notes: string;
  items: {
    productId: string;
    quantity: number;
    unit: string;
  }[];
}

export interface CreatedOrderItem {
  productId: string;
  name: string;
  barcode: string;
  quantity: number;
  unit: string;
  unitPriceUsd: number;
  unitPriceVes: number;
  subtotalUsd: number;
  subtotalVes: number;
}

export interface CreatedDeliveryOrderData {
  id: string;
  companyId: string;
  branchId: string;
  customerCedula: number;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  locationUrl: string;
  notes: string;
  items: CreatedOrderItem[];
  totalUsd: number;
  totalVes: number;
  status: string;
  confirmedAt: string | null;
  deliveredAt: string | null;
}

export interface CreateDeliveryOrderResponse {
  statusCode: number;
  message: string;
  data: CreatedDeliveryOrderData;
}
