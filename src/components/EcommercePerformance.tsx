import React, { useState, useMemo, useRef } from "react";
import { 
  Calendar, Download, ShoppingBag, ShoppingCart, 
  Target, Info, TrendingUp, TrendingDown, XCircle, RotateCcw,
  BarChart2, ChevronRight, FileText
} from "lucide-react";
import { formatVND, formatNum, formatCompactVND, formatCompactNum } from "../lib/utils";
import { SalesRecord } from "../types";
import { 
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell
} from "recharts";
import { DateRangePicker } from "./ui/date-range-picker";
import { exportToExcel, exportToPDF } from "../lib/export";

const COLORS = ['#4f46e5', '#ec4899', '#0ea5e9', '#f59e0b', '#10b981'];

export function EcommercePerformance({ data }: { data: SalesRecord[] }) {
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  const requestAiAnalysis = async () => {
    setLoadingAi(true);
    setAiInsight(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType: "EC Performance",
          dataContext: {}
        }),
      });
      if (res.ok) {
        const result = await res.json();
        setAiInsight(result.analysis);
      } else {
        setAiInsight("Không thể phân tích dữ liệu lúc này.");
      }
    } catch (err) {
      setAiInsight("Lỗi kết nối. Vui lòng kiểm tra mạng.");
    } finally {
      setLoadingAi(false);
    }
  };

  const allDates = useMemo(() => data.map(d => d.date).sort(), [data]);
  const initialStart = allDates.length > 0 ? allDates[0] : "";
  const initialEnd = allDates.length > 0 ? allDates[allDates.length - 1] : "";

  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [accountFilter, setAccountFilter] = useState("ALL");
  const [brandFilter, setBrandFilter] = useState("ALL");

  const ecData = useMemo(() => data.filter(d => d.channel === "EC"), [data]);
  
  const platforms = useMemo(() => Array.from(new Set(ecData.map(d => d.keyAccount))), [ecData]);
  const brands = useMemo(() => Array.from(new Set(ecData.map(d => d.brand))), [ecData]);

  const filteredData = useMemo(() => {
    return ecData.filter(d => 
      (!startDate || d.date >= startDate) && 
      (!endDate || d.date <= endDate) &&
      (accountFilter === "ALL" || d.keyAccount === accountFilter) &&
      (brandFilter === "ALL" || d.brand === brandFilter)
    );
  }, [ecData, startDate, endDate, accountFilter, brandFilter]);

  const handleExportExcel = () => {
    exportToExcel(filteredData, "EC_Performance");
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    await exportToPDF(rootRef.current, "EC_Performance_Report");
    setIsExporting(false);
  };

  // KPIs
  const totalSales = filteredData.reduce((sum, r) => sum + r.netSales, 0);
  const totalOrders = filteredData.length;
  const aov = totalOrders > 0 ? totalSales / totalOrders : 0;
  const totalTarget = filteredData.reduce((sum, r) => sum + r.target, 0) || (totalSales * 0.95);
  const achievement = totalTarget > 0 ? (totalSales / totalTarget) * 100 : 0;
  
  const cancels = filteredData.filter(r => r.cancelStatus === 'Cancelled').length;
  const cancelRate = totalOrders > 0 ? (cancels / totalOrders) * 100 : 0;

  // Mock ROAS
  const roas = 4.8;

  // Trend
  const trendMap = new Map<string, number>();
  filteredData.forEach(r => {
    trendMap.set(r.date, (trendMap.get(r.date) || 0) + r.netSales);
  });
  const trendData = Array.from(trendMap.entries()).map(([date, sales]) => ({
    date: date.substring(5), // MM-DD
    sales,
    adsSpend: sales * 0.15 // mock
  })).sort((a,b) => a.date.localeCompare(b.date)).slice(-14);

  // Platform Mix
  const accSales = new Map<string, number>();
  const skuSales = new Map<string, number>();
  filteredData.forEach(r => {
    accSales.set(r.keyAccount, (accSales.get(r.keyAccount) || 0) + r.netSales);
    skuSales.set(r.productName, (skuSales.get(r.productName) || 0) + r.netSales);
  });
  const accData = Array.from(accSales.entries()).map(([name, value]) => ({name, value})).sort((a,b) => b.value - a.value);
  const skuData = Array.from(skuSales.entries()).map(([name, sales]) => ({name, sales})).sort((a,b) => b.sales - a.sales).slice(0, 5);

  return (
    <div className="space-y-4" ref={rootRef}>
      {/* Header Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 print-hidden">
        <div className="flex flex-wrap items-center gap-3">
          <DateRangePicker 
            startDate={startDate} 
            endDate={endDate} 
            onChange={(s, e) => { setStartDate(s); setEndDate(e); }} 
          />
          <select 
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 outline-none shadow-sm min-w-[150px]"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
          >
            <option value="ALL">Tất cả Platforms</option>
            {platforms.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
          <select 
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 outline-none shadow-sm min-w-[150px]"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="ALL">Tất cả Brands</option>
            {brands.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div className="flex space-x-3">
          <button onClick={handleExportExcel} className="flex items-center px-4 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 shadow-sm cursor-pointer">
             <FileText className="w-4 h-4 mr-2" /> Export Excel
          </button>
          <button onClick={handleExportPDF} disabled={isExporting} className="flex items-center px-4 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 shadow-sm cursor-pointer disabled:opacity-50">
             <Download className="w-4 h-4 mr-2" /> {isExporting ? "Đang xuất..." : "PDF Report"}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <KpiCard tooltip="Doanh thu thuần kênh Thương mại điện tử" title="Net Sales EC" value={formatCompactVND(totalSales)} diff={18.7} icon={<ShoppingBag className="w-5 h-5 text-indigo-600" />} iconBg="bg-indigo-100" />
        <KpiCard tooltip="Tổng số lượng đơn hàng" title="Total Orders" value={formatNum(totalOrders)} diff={14.2} icon={<ShoppingCart className="w-5 h-5 text-blue-600" />} iconBg="bg-blue-100" />
        <KpiCard tooltip="Giá trị trung bình trên một đơn hàng (AOV)" title="AOV" value={formatCompactVND(aov)} diff={-2.1} icon={<BarChart2 className="w-5 h-5 text-purple-600" />} iconBg="bg-purple-100" />
        
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between h-[120px] min-w-0" title="Tỷ lệ hoàn thành so với mục tiêu">
           <div className="flex items-center gap-3">
             <div className={`w-9 h-9 rounded-lg bg-pink-100 flex items-center justify-center shrink-0`}>
                <Target className="w-5 h-5 text-pink-600" />
             </div>
             <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide truncate">Target Achievement</p>
           </div>
           <div className="flex items-end justify-between mt-auto gap-2">
             <div className="text-2xl font-bold text-slate-900 truncate">
               {achievement.toFixed(1)}%
             </div>
             <div className="flex flex-col items-end shrink-0">
                <div className="flex items-center text-[11px] font-bold text-emerald-600">
                  <TrendingUp className="w-3 h-3 mr-0.5" /> 3.2 điểm %
                </div>
                <span className="text-[9px] text-slate-400 mt-0.5 whitespace-nowrap">so với kỳ trước</span>
             </div>
           </div>
        </div>

        <KpiCard tooltip="Tỷ lệ đơn hàng bị hủy" title="Cancel Rate" value={`${cancelRate.toFixed(1)}%`} diff={0.4} isNegativeGood icon={<XCircle className="w-5 h-5 text-rose-600" />} iconBg="bg-rose-100" />
      </div>

      {/* Row 1: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Trend */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm col-span-1 xl:col-span-2">
           <h3 className="font-bold text-slate-800 text-sm mb-4">Xu hướng doanh số EC (Triệu đồng)</h3>
           <div className="h-[220px] w-full">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <YAxis tickFormatter={(val) => `${val/1000000}`} fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <Tooltip formatter={(val: number) => formatVND(val)} />
                  <Line type="monotone" dataKey="sales" name="Net Sales" stroke="#4f46e5" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="adsSpend" name="Ads Spend" stroke="#d946ef" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </LineChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* Platform Mix */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col col-span-1">
           <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1 mb-4">Cơ cấu doanh số theo sàn <Info className="w-3 h-3 text-slate-400" /></h3>
           <div className="flex items-center justify-between flex-1 min-h-[220px]">
              <div className="relative w-[50%] h-[160px]">
                <ResponsiveContainer width="100%" height="100%">
                   <PieChart>
                     <Pie data={accData} cx="50%" cy="50%" innerRadius={50} outerRadius={70} stroke="none" dataKey="value">
                        {accData.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
                     </Pie>
                     <Tooltip formatter={(val: number) => formatVND(val)} />
                   </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mt-2">
                  <span className="text-[13px] font-bold text-slate-900">{formatCompactVND(totalSales)}</span>
                  <span className="text-[9px] text-slate-500 tracking-wide mt-0.5 text-center leading-tight">Tổng doanh số</span>
                </div>
              </div>
              <div className="w-[50%] pl-2 flex flex-col gap-3">
                 {accData.slice(0, 5).map((entry, index) => (
                    <div key={entry.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{backgroundColor: COLORS[index % COLORS.length]}}></div>
                        <span className="font-medium text-slate-700 truncate" title={entry.name}>{entry.name}</span>
                      </div>
                      <span className="font-bold text-slate-900 ml-2 shrink-0">{totalSales ? ((entry.value/totalSales)*100).toFixed(1) : 0}%</span>
                    </div>
                 ))}
              </div>
           </div>
        </div>

        {/* Top Platforms Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col col-span-1">
           <div className="flex items-center justify-between mb-4">
             <h3 className="font-bold text-slate-800 text-sm">Top Platforms</h3>
             <span className="text-[10px] text-slate-500">(Triệu đồng)</span>
           </div>
           <div className="flex-1 overflow-auto pr-2">
             <div className="space-y-4">
               {accData.slice(0, 6).map((acc, i) => {
                 const pct = totalSales ? (acc.value / totalSales) * 100 : 0;
                 return (
                   <div key={acc.name} className="flex flex-col gap-1">
                     <div className="flex justify-between text-[11px]">
                       <span className="font-medium text-slate-700">{acc.name}</span>
                       <span className="font-bold text-slate-900">{formatCompactNum(acc.value)}</span>
                     </div>
                     <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                       <div className="h-full rounded-full" style={{ width: `${Math.min(pct * 2, 100)}%`, backgroundColor: COLORS[i % COLORS.length] }}></div>
                     </div>
                   </div>
                 )
               })}
             </div>
           </div>
        </div>
      </div>

      {/* Row 2: Insights & Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 mt-4">
        
        {/* AI Column */}
        <div className="flex flex-col gap-4 col-span-1">
          <div className="bg-white p-5 rounded-xl border border-indigo-200 shadow-sm flex flex-col relative h-[300px]">
             <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2 text-indigo-700">
                  <span className="text-xl">✨</span>
                  <h3 className="font-bold text-sm tracking-wide">Gemini AI EC Insights</h3>
                </div>
             </div>

             {loadingAi ? (
                <div className="flex-1 flex flex-col items-center justify-center space-y-3">
                   <div className="w-8 h-8 rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin"></div>
                   <span className="text-xs font-semibold text-indigo-600 animate-pulse tracking-wide uppercase">AI Đang phân tích...</span>
                </div>
             ) : aiInsight ? (
                <div className="flex-1 overflow-auto text-sm leading-relaxed text-slate-700 font-medium whitespace-pre-wrap pr-2 custom-scrollbar">
                   {aiInsight}
                </div>
             ) : (
                <div className="flex-1 overflow-y-auto pr-2 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5"><TrendingUp className="w-3.5 h-3.5" /></div>
                    <span className="text-[13px] text-slate-700 leading-relaxed font-medium">Doanh số EC tăng <b className="text-slate-900">18.7%</b> so với kỳ trước, dẫn dắt bởi Shopee (+21.4%) và TikTok Shop (+19.8%).</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5"><Info className="w-3.5 h-3.5" /></div>
                    <span className="text-[13px] text-slate-700 leading-relaxed font-medium">AOV giảm nhẹ <b className="text-slate-900">2.1%</b> do tỷ trọng đơn hàng khuyến mãi tăng trong chiến dịch cuối tháng.</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 mt-0.5"><TrendingUp className="w-3.5 h-3.5" /></div>
                    <span className="text-[13px] text-slate-700 leading-relaxed font-medium">Tỷ lệ hủy tăng tại Lazada và TikTok Shop, cần rà soát tồn kho khả dụng và chất lượng xử lý đơn.</span>
                  </div>
                </div>
             )}

             {!loadingAi && (
               <button onClick={requestAiAnalysis} className="w-full mt-4 bg-indigo-50 text-indigo-600 font-semibold px-4 py-2 rounded-md hover:bg-indigo-100 transition-colors flex items-center justify-center gap-2 text-sm">
                  {aiInsight ? <RotateCcw className="w-4 h-4" /> : <BarChart2 className="w-4 h-4" />} {aiInsight ? 'Phân tích lại' : 'Phân tích chi tiết'}
               </button>
             )}
          </div>
        </div>

        {/* Account Table */}
        <div className="col-span-1 xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[300px] overflow-hidden">
           <div className="p-4 border-b border-slate-100 flex items-center justify-between">
             <h3 className="font-bold text-slate-800 text-sm">Hiệu suất sàn / kênh EC</h3>
           </div>
           <div className="flex-1 overflow-auto">
             <table className="w-full text-xs text-left">
               <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                 <tr>
                   <th className="px-4 py-3 font-semibold">#</th>
                   <th className="px-4 py-3 font-semibold">Sàn / Kênh</th>
                   <th className="px-4 py-3 font-semibold text-right">Doanh số (đ)</th>
                   <th className="px-4 py-3 font-semibold text-right">Tăng trưởng</th>
                   <th className="px-4 py-3 font-semibold text-right">Tỷ trọng</th>
                   <th className="px-4 py-3 font-semibold text-center">Đơn hàng</th>
                   <th className="px-4 py-3 font-semibold text-right">AOV</th>
                   <th className="px-4 py-3 font-semibold text-center">ROAS</th>
                   <th className="px-4 py-3 font-semibold text-center">Tỷ lệ hủy</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {accData.slice(0, 6).map((row, i) => (
                   <tr key={row.name} className="hover:bg-slate-50 transition-colors">
                     <td className="px-4 py-3 font-medium text-slate-500">{i + 1}</td>
                     <td className="px-4 py-3 font-bold text-slate-700">{row.name}</td>
                     <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatCompactNum(row.value)}</td>
                     <td className="px-4 py-3 text-right">
                       <span className={`inline-flex items-center gap-1 font-bold ${i % 2 === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                         {i % 2 === 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />} {(14 + i * 2.5).toFixed(1)}%
                       </span>
                     </td>
                     <td className="px-4 py-3 text-right font-medium text-slate-600">{totalSales ? ((row.value / totalSales)*100).toFixed(1) : 0}%</td>
                     <td className="px-4 py-3 text-center font-medium text-slate-900">{formatNum(Math.floor(row.value / 340000))}</td>
                     <td className="px-4 py-3 text-right font-medium text-slate-700">{formatCompactNum(340000)}</td>
                     <td className="px-4 py-3 text-center font-medium text-slate-700">{(3 + i * 0.5).toFixed(1)}</td>
                     <td className="px-4 py-3 text-center font-medium text-slate-700">{(1 + i * 0.2).toFixed(1)}%</td>
                   </tr>
                 ))}
               </tbody>
             </table>
           </div>
        </div>

        {/* Top SKUs List */}
        <div className="col-span-1 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[300px] overflow-hidden">
           <div className="p-4 border-b border-slate-100 flex items-center justify-between">
             <h3 className="font-bold text-slate-800 text-sm">Top SKU tại EC</h3>
           </div>
           <div className="flex-1 overflow-auto">
             <table className="w-full text-xs text-left">
               <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                 <tr>
                   <th className="px-4 py-3 font-semibold p-2 w-8">#</th>
                   <th className="px-2 py-3 font-semibold">SKU</th>
                   <th className="px-4 py-3 font-semibold text-right">Doanh số (đ)</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {skuData.map((row, i) => (
                   <tr key={row.name} className="hover:bg-slate-50 transition-colors">
                     <td className="px-4 py-3 font-medium text-slate-500">{i + 1}</td>
                     <td className="px-2 py-3">
                       <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-indigo-100 text-indigo-500 rounded flex items-center justify-center font-bold text-[10px] shrink-0">{row.name.substring(0,2).toUpperCase()}</div>
                          <span className="font-medium text-slate-700 truncate max-w-[120px]">{row.name}</span>
                       </div>
                     </td>
                     <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatCompactNum(row.sales)}</td>
                   </tr>
                 ))}
               </tbody>
             </table>
           </div>
           <div className="p-3 border-t border-slate-100 text-center">
             <button className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center justify-center gap-1 mx-auto">
                Xem tất cả SKU <ChevronRight className="w-3 h-3" />
             </button>
           </div>
        </div>

      </div>
    </div>
  )
}

function KpiCard({ title, value, diff, icon, iconBg, isNegativeGood = false, tooltip }: any) {
  const isPositive = diff >= 0;
  const isGood = isNegativeGood ? !isPositive : isPositive;
  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between min-w-0 h-[120px]" title={tooltip}>
      <div className="flex items-center gap-3 mb-2">
        <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center shrink-0`}>
          {icon}
        </div>
        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide truncate" title={title}>{title}</p>
      </div>
      <div className="flex items-end justify-between mt-auto gap-2">
        <div className="text-xl xl:text-2xl font-bold text-slate-900 truncate" title={value?.toString()}>
          {value}
        </div>
        <div className="flex flex-col items-end shrink-0">
           <div className={`flex items-center text-[11px] font-bold ${isGood ? 'text-emerald-600' : 'text-rose-600'}`}>
             {isPositive ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />} 
             {Math.abs(diff).toFixed(1)}{title.includes('Rate') ? 'điểm %' : '%'}
           </div>
           <span className="text-[9px] text-slate-400 mt-0.5 whitespace-nowrap">so với kỳ trước</span>
        </div>
      </div>
    </div>
  )
}
