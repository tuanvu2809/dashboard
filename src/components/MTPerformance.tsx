import React, { useState, useMemo, useRef } from "react";
import { 
  Calendar, Download, RefreshCw, ShoppingBag, ShoppingCart, 
  Target, Info, TrendingUp, TrendingDown, Store,
  BarChart2, ChevronRight, FileText
} from "lucide-react";
import { formatVND, formatNum, formatCompactVND, formatCompactNum } from "../lib/utils";
import { SalesRecord } from "../types";
import { 
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, BarChart, Bar
} from "recharts";
import { DateRangePicker } from "./ui/date-range-picker";
import { exportToExcel, exportToPDF } from "../lib/export";

const COLORS = ['#6366f1', '#8b5cf6', '#d946ef', '#f43f5e', '#f97316', '#eab308'];

export function MTPerformance({ data }: { data: SalesRecord[] }) {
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
          reportType: "MT Performance",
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

  const mtData = useMemo(() => data.filter(d => d.channel === "MT"), [data]);
  
  const accounts = useMemo(() => Array.from(new Set(mtData.map(d => d.keyAccount))), [mtData]);
  const brands = useMemo(() => Array.from(new Set(mtData.map(d => d.brand))), [mtData]);

  // Simplify date filtering for mock
  const sortedDates = useMemo(() => Array.from(new Set(mtData.map(d => d.date))).sort(), [mtData]);
  
  const filteredData = useMemo(() => {
    return mtData.filter(d => 
      (!startDate || d.date >= startDate) && 
      (!endDate || d.date <= endDate) &&
      (accountFilter === "ALL" || d.keyAccount === accountFilter) &&
      (brandFilter === "ALL" || d.brand === brandFilter)
    );
  }, [mtData, startDate, endDate, accountFilter, brandFilter]);

  const handleExportExcel = () => {
    exportToExcel(filteredData, "MT_Performance");
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    await exportToPDF(rootRef.current, "MT_Performance_Report");
    setIsExporting(false);
  };

  // KPIs
  const totalSales = filteredData.reduce((sum, r) => sum + r.netSales, 0);
  const totalQty = filteredData.reduce((sum, r) => sum + r.salesQuantity, 0) || Math.floor(totalSales / 15000); // mock qty
  const totalTarget = filteredData.reduce((sum, r) => sum + r.target, 0) || (totalSales * 0.95);
  const achievement = totalTarget > 0 ? (totalSales / totalTarget) * 100 : 0;
  
  // Mock store metrics
  const storeCoverage = 92.3;
  const avgSalesPerStore = totalSales / 1200; // mock 1200 stores

  // Trend
  const trendMap = new Map<string, number>();
  filteredData.forEach(r => {
    trendMap.set(r.date, (trendMap.get(r.date) || 0) + r.netSales);
  });
  const trendData = Array.from(trendMap.entries()).map(([date, sales]) => ({
    date: date.substring(5), // MM-DD
    sales
  })).sort((a,b) => a.date.localeCompare(b.date)).slice(-14);

  // Account Mix
  const accSales = new Map<string, number>();
  filteredData.forEach(r => {
    accSales.set(r.keyAccount, (accSales.get(r.keyAccount) || 0) + r.netSales);
  });
  const accData = Array.from(accSales.entries()).map(([name, value]) => ({name, value})).sort((a,b) => b.value - a.value);

  // Top SKUs
  const skuSales = new Map<string, number>();
  filteredData.forEach(r => {
    skuSales.set(r.productName, (skuSales.get(r.productName) || 0) + r.netSales);
  });
  const topSkus  = Array.from(skuSales.entries())
    .map(([name, sales]) => ({ name, sales }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 5);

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
            <option value="ALL">Tất cả Key Accounts</option>
            {accounts.map(a => <option key={a} value={a}>{a}</option>)}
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
      <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard tooltip="Doanh thu thuần (đã trừ hủy/hoàn) của kênh MT" title="Net Sales MT" value={formatCompactVND(totalSales)} diff={12.8} icon={<ShoppingBag className="w-5 h-5 text-indigo-600" />} iconBg="bg-indigo-100" />
        <KpiCard tooltip="Tổng số lượng sản phẩm bán ra cho người tiêu dùng cuối" title="Sell-out Qty" value={formatNum(totalQty)} diff={8.7} icon={<ShoppingCart className="w-5 h-5 text-blue-600" />} iconBg="bg-blue-100" />
        
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between h-[120px] min-w-0" title="Tỷ lệ hoàn thành so với mục tiêu đề ra">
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
                  <TrendingUp className="w-3 h-3 mr-0.5" /> 4.6 điểm %
                </div>
                <span className="text-[9px] text-slate-400 mt-0.5 whitespace-nowrap">so với kỳ trước</span>
             </div>
           </div>
        </div>

        <KpiCard tooltip="Tỷ lệ tăng trưởng doanh số so với kỳ trước đó" title="Growth vs Last Period" value="12.8%" diff={12.8} icon={<TrendingUp className="w-5 h-5 text-emerald-600" />} iconBg="bg-emerald-100" />
      </div>

      {/* Row 1: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Trend */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
           <h3 className="font-bold text-slate-800 text-sm mb-4">Xu hướng doanh số MT (Triệu đồng)</h3>
           <div className="h-[220px] w-full">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <YAxis tickFormatter={(val) => `${val/1000000}`} fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <Tooltip formatter={(val: number) => formatVND(val)} />
                  <Line type="monotone" dataKey="sales" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
                </LineChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* Account Mix */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col">
           <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1 mb-4">Cơ cấu doanh số theo Key Account <Info className="w-3 h-3 text-slate-400" /></h3>
           <div className="flex items-center justify-between flex-1 h-[220px]">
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

        {/* Top Accounts Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col">
           <h3 className="font-bold text-slate-800 text-sm mb-4">Top Key Accounts</h3>
           <div className="flex-1 overflow-auto pr-2">
             <div className="space-y-4">
               {accData.slice(0, 6).map((acc, i) => {
                 const pct = totalSales ? (acc.value / totalSales) * 100 : 0;
                 return (
                   <div key={acc.name} className="flex flex-col gap-1">
                     <div className="flex justify-between text-xs">
                       <span className="font-medium text-slate-700">{acc.name}</span>
                       <span className="font-bold text-slate-900">{formatVND(acc.value)}</span>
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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* AI Column */}
        <div className="flex flex-col gap-4">
          <div className="bg-white p-5 rounded-xl border border-purple-200 shadow-sm flex flex-col relative h-[300px]">
             <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2 text-indigo-700">
                  <span className="text-xl">✨</span>
                  <h3 className="font-bold text-sm tracking-wide">Gemini AI MT Insights</h3>
                </div>
                {!loadingAi && (
                  <button 
                    onClick={requestAiAnalysis}
                    className="text-xs bg-indigo-50 text-indigo-600 font-semibold px-3 py-1.5 rounded-md hover:bg-indigo-100 transition-colors"
                  >
                    {aiInsight ? 'Phân tích lại' : 'Phân tích'}
                  </button>
                )}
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
                    <span className="text-[13px] text-slate-700 leading-relaxed font-medium">Doanh số MT tăng <b className="text-slate-900">12.8%</b> so với kỳ trước, chủ yếu nhờ tăng trưởng mạnh tại WinMart (+15.2%).</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5"><Info className="w-3.5 h-3.5" /></div>
                    <span className="text-[13px] text-slate-700 leading-relaxed font-medium">VinMart+ và Circle K tăng trưởng chậm (dưới 5%), cần đẩy mạnh chương trình khuyến mãi.</span>
                  </div>
               </div>
             )}
          </div>
        </div>

        {/* Account Table */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[300px] overflow-hidden">
           <div className="p-4 border-b border-slate-100 flex items-center justify-between">
             <h3 className="font-bold text-slate-800 text-sm">Hiệu suất Key Account / Chuỗi</h3>
           </div>
           <div className="flex-1 overflow-auto">
             <table className="w-full text-xs text-left">
               <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                 <tr>
                   <th className="px-4 py-3 font-semibold">#</th>
                   <th className="px-4 py-3 font-semibold">Key Account</th>
                   <th className="px-4 py-3 font-semibold text-right">Doanh số</th>
                   <th className="px-4 py-3 font-semibold text-right">Tăng trưởng</th>
                   <th className="px-4 py-3 font-semibold text-right">Tỷ trọng</th>
                   <th className="px-4 py-3 font-semibold text-center">Hoàn thành MT</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {accData.slice(0, 6).map((row, i) => (
                   <tr key={row.name} className="hover:bg-slate-50 transition-colors">
                     <td className="px-4 py-3 font-medium text-slate-500">{i + 1}</td>
                     <td className="px-4 py-3 font-bold text-slate-700">{row.name}</td>
                     <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatVND(row.value)}</td>
                     <td className="px-4 py-3 text-right">
                       <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                         <TrendingUp className="w-3 h-3" /> {(11.2 - i*1.5).toFixed(1)}%
                       </span>
                     </td>
                     <td className="px-4 py-3 text-right font-medium text-slate-600">{totalSales ? ((row.value / totalSales)*100).toFixed(1) : 0}%</td>
                     <td className="px-4 py-3 text-center">
                        <div className="w-full max-w-[80px] bg-slate-100 h-1.5 rounded-full overflow-hidden mx-auto">
                          <div className={`h-full rounded-full ${i < 4 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${(95 - i*4)}%` }}></div>
                        </div>
                     </td>
                   </tr>
                 ))}
               </tbody>
             </table>
           </div>
        </div>

      </div>
    </div>
  )
}

function KpiCard({ title, value, diff, icon, iconBg, tooltip }: any) {
  const isPositive = diff >= 0;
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
           <div className={`flex items-center text-[11px] font-bold ${isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
             {isPositive ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />} 
             {Math.abs(diff).toFixed(1)}%
           </div>
           <span className="text-[9px] text-slate-400 mt-0.5 whitespace-nowrap">so với kỳ trước</span>
        </div>
      </div>
    </div>
  )
}
