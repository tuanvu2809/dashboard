import React from "react";
import { parse } from "papaparse";
import { Button } from "./ui/card";
import { UploadCloud, Download } from "lucide-react";
import { SalesRecord } from "../types";
import * as XLSX from "xlsx";

export function DataUploader({ onDataLoaded }: { onDataLoaded: (data: SalesRecord[]) => void }) {
  const [loading, setLoading] = React.useState(false);

  const templateHeaders = [
    "Date", "Channel", "Key Account", "Store", "SKU", "Product Name", 
    "Brand", "Category", "Order ID", "Customer ID", "Sales Quantity", "Gross Sales", 
    "Net Sales", "Discount", "Voucher", "Ads Cost", "Affiliate Cost", "Cancel Status", 
    "Refund Status", "Target", "Forecast", "Inventory"
  ];

  const handleDownloadCSV = () => {
    const csvContent = "data:text/csv;charset=utf-8," + templateHeaders.join(",") + "\n";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "fmcg_sales_template.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDownloadXLSX = () => {
    const ws = XLSX.utils.aoa_to_sheet([templateHeaders]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, "fmcg_sales_template.xlsx");
  };

  const processMappedData = (dataArray: any[]) => {
    return dataArray.map((row: any) => {
      let d = row.Date || row.date;
      let finalDate = new Date().toISOString().split('T')[0];
      
      if (d) {
        if (typeof d === 'number') {
           // Excel serial date starting from 1900-01-01
           const excelEpoch = new Date(1899, 11, 30);
           const jsDate = new Date(excelEpoch.getTime() + d * 86400000);
           finalDate = jsDate.toISOString().split('T')[0];
        } else if (typeof d === 'string') {
           // Try to parse string to ISO
           const parsed = new Date(d);
           if (!isNaN(parsed.getTime())) {
             finalDate = parsed.toISOString().split('T')[0];
           } else {
             finalDate = String(d);
           }
        } else if (d instanceof Date) {
           finalDate = d.toISOString().split('T')[0];
        } else {
           finalDate = String(d);
        }
      }

      return {
      date: finalDate,
      channel: String(row.Channel || row.channel || "UNKNOWN"),
      keyAccount: String(row["Key Account"] || row.keyAccount || row.Platform || row.platform || ""),
      store: String(row.Store || row.store || ""),
      sku: String(row.SKU || row.sku || "UNKNOWN_SKU"),
      productName: String(row["Product Name"] || row.productName || "Unknown Product"),
      brand: String(row.Brand || row.brand || "UNKNOWN_BRAND"),
      category: String(row.Category || row.category || "UNKNOWN_CATEGORY"),
      orderId: String(row["Order ID"] || row.orderId || Math.random().toString()),
      customerId: String(row["Customer ID"] || row.customerId || "CUST_001"),
      salesQty: Number(row["Sales Quantity"] || row.salesQty || 0),
      grossSales: Number(row["Gross Sales"] || row.grossSales || 0),
      netSales: Number(row["Net Sales"] || row.netSales || 0),
      discount: Number(row.Discount || row.discount || 0),
      voucher: Number(row.Voucher || row.voucher || 0),
      adsCost: Number(row["Ads Cost"] || row.adsCost || 0),
      affiliateCost: Number(row["Affiliate Cost"] || row.affiliateCost || 0),
      cancelStatus: row["Cancel Status"] || row.cancelStatus || "Completed",
      refundStatus: row["Refund Status"] || row.refundStatus || "None",
      target: Number(row.Target || row.target || 0),
      forecast: Number(row.Forecast || row.forecast || 0),
      inventory: Number(row.Inventory || row.inventory || 0),
    };
    });
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);

    if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json(worksheet) as any[];
          
          const mappedData = processMappedData(json);
          onDataLoaded(mappedData);
        } catch (error) {
          console.error("Excel parse error:", error);
        } finally {
          setLoading(false);
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          const mappedData = processMappedData(results.data as any[]);
          onDataLoaded(mappedData);
          setLoading(false);
        },
        error: (error) => {
          console.error("Parse error:", error);
          setLoading(false);
        }
      });
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed border-slate-300 rounded-lg bg-white shadow-sm mb-6">
      <UploadCloud className="w-12 h-12 text-slate-400 mb-4" />
      <h3 className="text-sm font-bold tracking-wide uppercase text-slate-800 mb-1">Tải lên dữ liệu bán hàng</h3>
      <p className="text-xs text-slate-500 mb-6 text-center max-w-sm">Hỗ trợ định dạng CSV và XLSX. Vui lòng sử dụng file mẫu nếu bạn chưa có file dữ liệu cấu trúc chuẩn.</p>
      
      <div className="flex flex-col sm:flex-row gap-4 items-center mb-8">
        <label className="cursor-pointer inline-flex items-center justify-center whitespace-nowrap rounded font-semibold transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 bg-blue-600 text-white shadow-sm hover:bg-blue-700 px-4 py-2 text-sm">
          <span>{loading ? "Đang xử lý..." : "Chọn file Upload"}</span>
          <input type="file" accept=".csv,.xlsx,.xls" className="hidden" disabled={loading} onChange={handleFileUpload} />
        </label>
        
        <Button variant="outline" onClick={() => {
           const mockData = generateMockData(500);
           onDataLoaded(mockData);
        }}>
          Dùng Mock Data
        </Button>
      </div>

      <div className="flex space-x-4 border-t border-slate-100 pt-6 mt-2 w-full max-w-sm justify-center">
        <Button variant="ghost" size="sm" onClick={handleDownloadCSV} className="text-slate-500">
          <Download className="w-4 h-4 mr-2" /> Template (.CSV)
        </Button>
        <Button variant="ghost" size="sm" onClick={handleDownloadXLSX} className="text-slate-500">
          <Download className="w-4 h-4 mr-2" /> Template (.XLSX)
        </Button>
      </div>
    </div>
  );
}

function generateMockData(rows: number): SalesRecord[] {
  const data: SalesRecord[] = [];
  const channels = ["MT", "EC"];
  const mtAccounts = ["WinMart", "Co.op Mart", "BHX", "Vin"];
  const ecomPlatforms = ["Shopee", "Lazada", "TikTok Shop"];
  const brands = ["Brand A", "Brand B", "Brand C"];
  
  for(let i=0; i<rows; i++) {
    const isEcom = Math.random() > 0.4;
    const qty = Math.floor(Math.random() * 50) + 1;
    const price = 50000 + Math.floor(Math.random() * 200000);
    const gross = qty * price;
    const discount = gross * (Math.random() * 0.2);
    
    // recent 30 days
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(Math.random() * 30));
    
    data.push({
      date: d.toISOString().split('T')[0],
      channel: isEcom ? "EC" : "MT",
      keyAccount: isEcom ? ecomPlatforms[Math.floor(Math.random() * ecomPlatforms.length)] : mtAccounts[Math.floor(Math.random() * mtAccounts.length)],
      store: "",
      sku: `SKU-${Math.floor(Math.random() * 20) + 1}`,
      productName: `Sản phẩm ${Math.floor(Math.random() * 20) + 1}`,
      brand: brands[Math.floor(Math.random() * brands.length)],
      category: "Food",
      orderId: `ORD-${Math.floor(Math.random() * 100000)}`,
      customerId: `CUS-${Math.floor(Math.random() * 1000)}`,
      salesQty: qty,
      grossSales: gross,
      discount: discount,
      voucher: isEcom ? gross * 0.05 : 0,
      netSales: gross - discount - (isEcom ? gross * 0.05 : 0),
      adsCost: isEcom ? gross * 0.1 : 0,
      affiliateCost: 0,
      cancelStatus: "Completed",
      refundStatus: "None",
      target: gross * 1.2, // mock target slightly higher
      forecast: gross * 1.1,
      inventory: 1000
    });
  }
  return data;
}
