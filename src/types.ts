export interface SalesRecord {
  date: string;
  channel: string;
  platform?: string;
  keyAccount: string;
  store: string;
  sku: string;
  productName: string;
  brand: string;
  category: string;
  orderId: string;
  customerId: string;
  salesQty: number;
  grossSales: number;
  netSales: number;
  discount: number;
  voucher: number;
  adsCost: number;
  affiliateCost: number;
  cancelStatus: string;
  refundStatus: string;
  target: number;
  forecast: number;
  inventory: number;
}

export interface ReportTemplate {
  report_id: string;
  report_name: string;
  report_type: string;
  required_fields: string[];
  metrics: string[];
  dimensions: string[];
  filters: string[];
  chart_types: string[];
  ai_prompt: string;
  export_format: string[];
}
