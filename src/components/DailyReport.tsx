import React, { useState, useMemo, useRef } from "react";
import { 
  Calendar, Download, RefreshCw, ShoppingBag, ShoppingCart, 
  Wallet, Target, XCircle, RotateCcw, Info, TrendingUp, TrendingDown,
  MoreHorizontal, Play, BarChart2, ChevronRight, Maximize2, FileText
} from "lucide-react";
import { formatVND, formatNum, formatCompactVND, formatCompactNum } from "../lib/utils";
import { SalesRecord } from "../types";
import { 
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from "recharts";
import { exportToExcel, exportToPDF } from "../lib/export";

const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#f97316'];

export function DailyReport({ data }: { data: SalesRecord[] }) {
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
          reportType: "Daily Report",
          dataContext: {}
        }),
      });
      if (res.ok) {
        const result = await res.json();
        setAiInsight(result.analysis);
      } else {
        setAiInsight("Không thể phân tích dữ liệu lúc này. Vui lòng thử lại sau.");
      }
    } catch (err) {
      setAiInsight("Lỗi kết nối. Vui lòng kiểm tra mạng.");
    } finally {
      setLoadingAi(false);
    }
  };

  // Sort dates to find latest 2 days for "Today" vs "Yesterday" mock
  const sortedDates = useMemo(() => Array.from(new Set(data.map(d => d.date))).sort().reverse(), [data]);
  
  const [selectedDate, setSelectedDate] = useState(sortedDates[0] || new Date().toISOString().split('T')[0]);
  const [selectedCompareDate, setSelectedCompareDate] = useState(sortedDates[1] || selectedDate);
  const [selectedChannel, setSelectedChannel] = useState("ALL");

  const channels = useMemo(() => Array.from(new Set(data.map(d => d.channel))), [data]);

  const todayData = useMemo(() => data.filter(d => d.date === selectedDate && (selectedChannel === "ALL" || d.channel === selectedChannel)), [data, selectedDate, selectedChannel]);
  const yesterdayData = useMemo(() => data.filter(d => d.date === selectedCompareDate && (selectedChannel === "ALL" || d.channel === selectedChannel)), [data, selectedCompareDate, selectedChannel]);

  const handleExportExcel = () => {
    exportToExcel(todayData, "Daily_Report");
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    await exportToPDF(rootRef.current, "Daily_Report");
    setIsExporting(false);
  };

  // Aggregations Today
  const netSalesToday = todayData.reduce((sum, r) => sum + r.netSales, 0);
  const targetToday = todayData.reduce((sum, r) => sum + r.target, 0) || Math.max(netSalesToday * 1.5, 1);
  const ordersToday = todayData.length;
  const aovToday = ordersToday > 0 ? netSalesToday / ordersToday : 0;
  const cancelsToday = todayData.filter(r => r.cancelStatus === 'Cancelled').length;
  const cancelRateToday = ordersToday > 0 ? (cancelsToday / ordersToday) * 100 : 0;
  const refundsToday = todayData.filter(r => r.refundStatus === 'Refunded').length;
  const refundRateToday = ordersToday > 0 ? (refundsToday / ordersToday) * 100 : 0;
  const achievementToday = (netSalesToday / targetToday) * 100;

  // Aggregations Yesterday
  const netSalesYesterday = yesterdayData.reduce((sum, r) => sum + r.netSales, 0) || 1;
  const ordersYesterday = yesterdayData.length || 1;
  const aovYesterday = ordersYesterday > 0 ? netSalesYesterday / ordersYesterday : 0;
  const cancelsYesterday = yesterdayData.filter(r => r.cancelStatus === 'Cancelled').length;
  const cancelRateYesterday = ordersYesterday > 0 ? (cancelsYesterday / ordersYesterday) * 100 : 0;
  const refundsYesterday = yesterdayData.filter(r => r.refundStatus === 'Refunded').length;
  const refundRateYesterday = ordersYesterday > 0 ? (refundsYesterday / ordersYesterday) * 100 : 0;

  // Differences
  const netSalesDiff = ((netSalesToday - netSalesYesterday) / netSalesYesterday) * 100;
  const ordersDiff = ((ordersToday - ordersYesterday) / ordersYesterday) * 100;
  const aovDiff = aovYesterday > 0 ? ((aovToday - aovYesterday) / aovYesterday) * 100 : 0;
  const cancelRateDiff = cancelRateToday - cancelRateYesterday;
  const refundRateDiff = refundRateToday - refundRateYesterday;

  // Hourly Trend (Mocked)
  const hourlyTrend = useMemo(() => {
    return Array.from({length: 8}).map((_, i) => {
      const hour = i * 3; // 00h, 03h, 06h...
      return {
         hour: `${hour.toString().padStart(2, '0')}h`,
         today: netSalesToday * (Math.random() * 0.15 + 0.05) / 1000000, // scaled to M
         yesterday: netSalesYesterday * (Math.random() * 0.15 + 0.05) / 1000000
      };
    });
  }, [netSalesToday, netSalesYesterday]);

  // Channel Mix inside Donut
  const channelDataMap = new Map<string, number>();
  todayData.forEach(r => {
    channelDataMap.set(r.channel, (channelDataMap.get(r.channel) || 0) + r.netSales);
  });
  const pieData = Array.from(channelDataMap.entries()).map(([name, value]) => ({name, value}));
  pieData.sort((a,b) => b.value - a.value);

  // Top SKUs
  const skuSales = new Map<string, number>();
  todayData.forEach(r => {
    skuSales.set(r.productName, (skuSales.get(r.productName) || 0) + r.netSales);
  });
  const topSkus = Array.from(skuSales.entries())
    .map(([name, sales]) => ({ name, sales }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 5);

  // Key Accounts Breakdown
  const accountMap = new Map<string, { sales: number, orders: number, cancels: number, refunds: number, yesterdaySales: number }>();
  todayData.forEach(r => {
    const acc = accountMap.get(r.keyAccount) || { sales: 0, orders: 0, cancels: 0, refunds: 0, yesterdaySales: 0 };
    acc.sales += r.netSales;
    acc.orders += 1;
    if (r.cancelStatus === 'Cancelled') acc.cancels += 1;
    if (r.refundStatus === 'Refunded') acc.refunds += 1;
    accountMap.set(r.keyAccount, acc);
  });
  yesterdayData.forEach(r => {
     if (accountMap.has(r.keyAccount)) {
       const acc = accountMap.get(r.keyAccount)!;
       acc.yesterdaySales += r.netSales;
       accountMap.set(r.keyAccount, acc);
     }
  });

  const accountRows = Array.from(accountMap.entries())
    .filter(([name]) => name.trim() !== '')
    .map(([name, metric]) => {
       const growth = metric.yesterdaySales ? ((metric.sales - metric.yesterdaySales)/metric.yesterdaySales)*100 : 0;
       const weight = netSalesToday ? (metric.sales / netSalesToday) * 100 : 0;
       const accAov = metric.orders ? (metric.sales / metric.orders) : 0;
       const cancelR = metric.orders ? (metric.cancels / metric.orders) * 100 : 0;
       const refundR = metric.orders ? (metric.refunds / metric.orders) * 100 : 0;
       
       return { name, sales: metric.sales, growth, weight, orders: metric.orders, aov: accAov, cancelRate: cancelR, refundRate: refundR };
    }).sort((a,b) => b.sales - a.sales);

  return (
    <div className="space-y-4" ref={rootRef}>
      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-3 rounded-lg border border-slate-200 shadow-sm print-hidden">
        <div className="flex items-center gap-3">
          <div className="flex items-center border border-slate-200 rounded-md py-1 px-3 bg-white shadow-sm focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500">
             <Calendar className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
             <div className="flex flex-col min-w-[100px]">
               <span className="text-[10px] text-slate-500 leading-none mb-0.5">Thời gian</span>
               <select 
                 className="text-sm font-semibold text-slate-700 leading-tight bg-transparent outline-none cursor-pointer appearance-none p-0 border-0"
                 value={selectedDate}
                 onChange={(e) => setSelectedDate(e.target.value)}
               >
                 {sortedDates.map(d => <option key={d} value={d}>{d}</option>)}
               </select>
             </div>
          </div>
          <div className="flex items-center border border-slate-200 rounded-md py-1 px-3 bg-white shadow-sm focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500">
             <Download className="w-4 h-4 text-slate-400 mr-2 rotate-90 shrink-0" />
             <div className="flex flex-col min-w-[100px]">
               <span className="text-[10px] text-slate-500 leading-none mb-0.5">So với</span>
               <select 
                 className="text-sm font-semibold text-slate-700 leading-tight bg-transparent outline-none cursor-pointer appearance-none p-0 border-0"
                 value={selectedCompareDate}
                 onChange={(e) => setSelectedCompareDate(e.target.value)}
               >
                 {sortedDates.map(d => <option key={d} value={d}>{d}</option>)}
               </select>
             </div>
          </div>
          <div className="flex items-center border border-slate-200 rounded-md py-1 px-3 bg-white shadow-sm focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500">
             <Info className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
             <div className="flex flex-col min-w-[110px]">
               <span className="text-[10px] text-slate-500 leading-none mb-0.5">Kênh</span>
               <select
                 className="text-sm font-semibold text-slate-700 leading-tight bg-transparent outline-none cursor-pointer appearance-none p-0 border-0"
                 value={selectedChannel}
                 onChange={(e) => setSelectedChannel(e.target.value)}
               >
                 <option value="ALL">Tất cả kênh</option>
                 {channels.map(c => <option key={c} value={c}>{c}</option>)}
               </select>
             </div>
          </div>
        </div>
        <div className="flex space-x-3">
          <button onClick={handleExportExcel} className="flex items-center px-4 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 shadow-sm cursor-pointer">
             <FileText className="w-4 h-4 mr-2" />
             Xuất Excel
          </button>
          <button onClick={handleExportPDF} disabled={isExporting} className="flex items-center px-4 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 shadow-sm cursor-pointer disabled:opacity-50">
             <Download className="w-4 h-4 mr-2" />
             {isExporting ? "Đang xuất..." : "PDF Report"}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard 
          tooltip="Tổng doanh thu thuần đã trừ đi hủy/hoàn trong ngày"
          title="Doanh số thuần" 
          value={formatCompactVND(netSalesToday)} 
          diff={netSalesDiff} 
          icon={<ShoppingBag className="w-5 h-5 text-indigo-600" />}
          iconBg="bg-indigo-100"
        />
        <KpiCard 
          tooltip="Tổng số đơn hàng phát sinh trong ngày"
          title="Số đơn hàng" 
          value={formatCompactNum(ordersToday)} 
          diff={ordersDiff} 
          icon={<ShoppingCart className="w-5 h-5 text-blue-600" />}
          iconBg="bg-blue-100"
        />
        <KpiCard 
          tooltip="Giá trị trung bình trên một đơn hàng"
          title="Giá trị đơn TB (AOV)" 
          value={formatCompactVND(aovToday)} 
          diff={aovDiff} 
          icon={<Wallet className="w-5 h-5 text-purple-600" />}
          iconBg="bg-purple-100"
        />
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between h-[120px] min-w-0" title="Tỷ lệ hoàn thành so với mục tiêu đề ra">
           <div className="flex items-center gap-3">
             <div className={`w-9 h-9 rounded-lg bg-pink-100 flex items-center justify-center shrink-0`}>
                <Target className="w-5 h-5 text-pink-600" />
             </div>
             <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide truncate">Hoàn thành MT</p>
           </div>
           <div className="flex flex-col gap-2 mt-2">
              <div className="text-xl xl:text-2xl font-bold text-slate-900 leading-none truncate w-full">
                 {achievementToday.toFixed(1)}%
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden shrink-0 mt-1">
                 <div className="bg-pink-500 h-full transition-all duration-500 rounded-full" style={{ width: `${Math.min(achievementToday, 100)}%` }}></div>
              </div>
              <div className="text-[10px] text-slate-500 font-medium truncate w-full" title={`Mục tiêu: ${formatVND(targetToday)}`}>MT: {formatCompactVND(targetToday)}</div>
           </div>
        </div>
        <KpiCard 
          tooltip="Từ chối/hủy đơn hàng trước khi giao"
          title="Tỷ lệ hủy" 
          value={`${cancelRateToday.toFixed(1)}%`} 
          diff={cancelRateDiff} 
          isNegativeGood
          suffix="điểm %"
          icon={<XCircle className="w-5 h-5 text-rose-600" />}
          iconBg="bg-rose-100"
        />
        <KpiCard 
          tooltip="Hoàn trả đơn hàng do sai/hỏng hoặc khách từ chối nhận"
          title="Tỷ lệ hoàn" 
          value={`${refundRateToday.toFixed(1)}%`} 
          diff={refundRateDiff} 
          isNegativeGood
          suffix="điểm %"
          icon={<RotateCcw className="w-5 h-5 text-violet-600" />}
          iconBg="bg-violet-100"
        />
      </div>

      {/* Row 1: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Hourly trend */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm col-span-2">
           <div className="flex justify-between items-center mb-4">
             <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1">Xu hướng doanh số theo giờ <Info className="w-3 h-3 text-slate-400" /></h3>
             <div className="flex items-center gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-indigo-600 font-semibold"><div className="w-3 h-1 bg-indigo-600 rounded"></div> Hôm nay</div>
                <div className="flex items-center gap-1.5 text-indigo-300 font-semibold ml-2"><div className="w-3 h-1 bg-indigo-300 rounded border border-dashed border-indigo-400"></div> Hôm qua</div>
                <button className="p-1 text-slate-500 bg-white border border-slate-200 rounded ml-2 shadow-sm"><Maximize2 className="w-3 h-3" /></button>
             </div>
           </div>
           <div className="h-[220px] w-full">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hourlyTrend} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                  <XAxis dataKey="hour" fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <YAxis tickFormatter={(val) => `${val}M`} fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <Tooltip formatter={(val: number) => `${val.toFixed(2)}M`} />
                  <Line type="monotone" dataKey="today" stroke="#4f46e5" strokeWidth={3} name="Hôm nay" dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="yesterday" stroke="#a5b4fc" strokeWidth={2} strokeDasharray="5 5" name="Hôm qua" dot={{r:3}} />
                </LineChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* Channel Mix Donut */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col">
           <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1 mb-4 mb-auto">Cơ cấu theo kênh <Info className="w-3 h-3 text-slate-400" /></h3>
           <div className="flex items-center justify-between flex-1 h-[220px]">
              <div className="relative w-[50%] h-[160px]">
                <ResponsiveContainer width="100%" height="100%">
                   <PieChart>
                     <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={70} stroke="none" dataKey="value">
                        {pieData.map((entry, index) => <Cell key={entry.name} fill={entry.name.toLowerCase().includes('ec') || entry.name.toLowerCase().includes('ecom') ? '#4f46e5' : (entry.name.toLowerCase().includes('mt') ? '#a855f7' : COLORS[index % COLORS.length])} />)}
                     </Pie>
                     <Tooltip formatter={(val: number) => formatVND(val)} />
                   </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mt-2">
                  <span className="text-[13px] font-bold text-slate-900">{formatNum(netSalesToday/1000000000)}B đ</span>
                  <span className="text-[9px] text-slate-500 tracking-wide mt-0.5 max-w-[80px] text-center leading-tight">Tổng doanh số</span>
                </div>
              </div>
              <div className="w-[50%] pl-2 flex flex-col gap-4">
                 {pieData.map((entry, index) => {
                    const color = entry.name.toLowerCase().includes('ec') || entry.name.toLowerCase().includes('ecom') ? '#4f46e5' : (entry.name.toLowerCase().includes('mt') ? '#a855f7' : COLORS[index % COLORS.length]);
                    return (
                      <div key={entry.name} className="flex flex-col text-sm border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-2.5 h-2.5 rounded-full" style={{backgroundColor: color}}></div>
                          <span className="font-bold text-slate-800 truncate" title={entry.name}>{entry.name}</span>
                        </div>
                        <div className="flex items-center justify-between pl-4 text-xs font-medium text-slate-600">
                          <span>{formatNum(entry.value/1000000000)}B đ</span>
                          <span className="font-bold text-slate-900">{netSalesToday ? ((entry.value/netSalesToday)*100).toFixed(1) : 0}%</span>
                        </div>
                      </div>
                    )
                 })}
              </div>
           </div>
        </div>
      </div>

      {/* Row 2: AI Details and Top SKU */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gemini AI Card */}
        <div className="bg-gradient-to-br from-indigo-800 to-purple-900 p-6 rounded-xl border border-indigo-700 shadow-sm flex flex-col justify-between text-white relative h-[300px] hover:shadow-md transition-shadow">
           <div className="absolute top-0 right-0 p-8 opacity-20 pointer-events-none">
              <svg width="150" height="150" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
                <path fill="#fff" d="M0,0 L200,0 L200,200 L0,200 Z" opacity="0"/>
                <path fill="#e0e7ff" d="M34,-48.3C49.9,-27.1,72.7,-13.6,73.1,0.4C73.5,14.5,51.6,29,35.6,40C19.7,51.1,9.8,58.7,-3.2,61.9C-16.2,65.1,-32.5,63.9,-44.7,52.8C-56.9,41.7,-65.1,20.8,-63.9,1.1C-62.8,-18.6,-52.3,-37.2,-40.1,-58.3C-27.9,-79.4,-13.9,-103.1,0.8,-103.9C15.5,-104.7,31,-82.7,34,-48.3Z" transform="translate(100 100) scale(1.5)" />
              </svg>
           </div>
           <div className="z-10 flex-col flex h-full">
              <div className="flex items-center justify-between mb-4 text-indigo-200">
                <div className="flex items-center gap-2">
                  <span className="text-xl">✨</span>
                  <h3 className="font-bold uppercase tracking-wider text-sm">Gemini AI Daily Insights</h3>
                </div>
              </div>

              {loadingAi ? (
                <div className="flex-1 flex flex-col items-center justify-center space-y-3">
                   <div className="w-8 h-8 rounded-full border-2 border-indigo-200 border-t-white animate-spin"></div>
                   <span className="text-xs font-semibold text-indigo-200 animate-pulse tracking-wide uppercase">AI Đang phân tích...</span>
                </div>
              ) : aiInsight ? (
                <div className="flex-1 overflow-auto text-sm leading-relaxed text-indigo-50 font-medium whitespace-pre-wrap pr-2 custom-scrollbar">
                   {aiInsight}
                </div>
              ) : (
                <ul className="space-y-4 mt-4 flex-1">
                  <li className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5"><TrendingUp className="w-3 h-3" /></div>
                    <span className="text-sm text-indigo-100 font-medium">EC tăng trưởng mạnh với <b className="text-white">+18,7%</b> nhờ chiến dịch ngày đôi và tăng ngân sách ads.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-indigo-500/30 text-indigo-300 flex items-center justify-center shrink-0 mt-0.5"><ShoppingBag className="w-3 h-3" /></div>
                    <span className="text-sm text-indigo-100 font-medium">Kênh MT duy trì ổn định, tăng <b className="text-white">+8,1%</b> nhờ tăng trưng bày tại WinMart.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0 mt-0.5"><TrendingUp className="w-3 h-3" /></div>
                    <span className="text-sm text-indigo-100 font-medium">Tỷ lệ hủy tăng nhẹ 0,3 điểm %, cần theo dõi đơn hủy từ Shopee (tăng 9%).</span>
                  </li>
                </ul>
              )}
           </div>
           
           {!loadingAi && (
             <button 
               onClick={requestAiAnalysis}
               className="z-10 mt-6 self-start bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 px-6 rounded-lg shadow-sm transition-colors text-sm flex items-center gap-2 border border-indigo-500/50"
             >
               {aiInsight ? <RotateCcw className="w-4 h-4" /> : <BarChart2 className="w-4 h-4" />}
               {aiInsight ? 'Phân tích lại' : 'Phân tích chi tiết'} <ChevronRight className="w-4 h-4" />
             </button>
           )}
        </div>

        {/* Top SKUs */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col h-[300px]">
           <div className="flex justify-between items-center mb-4">
             <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1">Top SKU hôm nay <Info className="w-3 h-3 text-slate-400" /></h3>
           </div>
           <div className="flex-1 overflow-auto">
             <div className="w-full text-xs font-bold text-slate-500 flex items-center pb-2 border-b border-slate-200 px-2 uppercase tracking-wide">
               <div className="w-8">#</div>
               <div className="flex-1">Sản phẩm</div>
               <div className="w-28 text-right">Doanh số</div>
               <div className="w-24 text-right pr-2">Tỷ trọng</div>
             </div>
             {topSkus.map((sku, index) => {
               const percentage = netSalesToday ? ((sku.sales / netSalesToday) * 100) : 0;
               return (
               <div key={sku.name} className="flex items-center text-sm py-3 px-2 border-b border-slate-50 hover:bg-slate-50 transition-colors group">
                 <div className="w-8 font-bold text-slate-400 text-xs">{index + 1}</div>
                 <div className="flex-1 font-medium text-slate-700 truncate pr-4" title={sku.name}>{sku.name}</div>
                 <div className="w-28 text-right font-bold text-indigo-600">{formatVND(sku.sales)}</div>
                 <div className="w-24 flex items-center justify-end gap-2 pr-2">
                   <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden shrink-0 mt-0.5 hidden sm:block">
                     <div className="bg-indigo-400 h-full rounded-full" style={{ width: `${Math.min(percentage, 100)}%` }}></div>
                   </div>
                   <span className="font-semibold text-slate-600 min-w-[36px] text-right">{percentage.toFixed(1)}%</span>
                 </div>
               </div>
             )})}
           </div>
        </div>
      </div>

      {/* Row 3: Account Performance Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
         <div className="p-4 border-b border-slate-100 flex items-center gap-2">
           <h3 className="font-bold text-slate-800 text-sm">Hiệu suất kênh / Key Account</h3>
           <Info className="w-3 h-3 text-slate-400" />
         </div>
         <div className="overflow-x-auto">
           <table className="w-full text-sm text-left">
             <thead className="bg-[#f8ebff]/50 text-indigo-900 border-b border-slate-200 font-semibold text-[11px] uppercase tracking-wider">
               <tr>
                 <th className="px-4 py-3 font-semibold">Kênh / Key Account</th>
                 <th className="px-4 py-3 font-semibold text-right">Doanh số</th>
                 <th className="px-4 py-3 font-semibold text-right">Tăng trưởng</th>
                 <th className="px-4 py-3 font-semibold text-right">Tỷ trọng</th>
                 <th className="px-4 py-3 font-semibold text-center">Số đơn hàng</th>
                 <th className="px-4 py-3 font-semibold text-right">Giá trị đơn TB (AOV)</th>
                 <th className="px-4 py-3 font-semibold text-center">Tỷ lệ hủy</th>
                 <th className="px-4 py-3 font-semibold text-center">Tỷ lệ hoàn</th>
               </tr>
             </thead>
             <tbody className="divide-y divide-slate-100">
               {accountRows.map((row) => (
                 <tr key={row.name} className="hover:bg-slate-50 transition-colors">
                   <td className="px-4 py-3.5">
                     <div className="flex items-center gap-3">
                       <div className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center shrink-0">
                         {row.name.toLowerCase().includes('ec') || row.name.toLowerCase().includes('shopee') ? 
                            <ShoppingCart className="w-3.5 h-3.5 text-indigo-500" /> : 
                            <ShoppingBag className="w-3.5 h-3.5 text-pink-500" />
                         }
                       </div>
                       <span className="font-bold text-slate-700">{row.name}</span>
                     </div>
                   </td>
                   <td className="px-4 py-3.5 text-right font-medium text-slate-900">{formatVND(row.sales)}</td>
                   <td className="px-4 py-3.5 text-right">
                     <span className={`inline-flex items-center gap-1 font-bold text-xs ${row.growth >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                       {row.growth >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                       {Math.abs(row.growth).toFixed(1)}%
                     </span>
                   </td>
                   <td className="px-4 py-3.5 text-right font-medium text-slate-600">{row.weight.toFixed(1)}%</td>
                   <td className="px-4 py-3.5 text-center font-medium text-slate-900">{formatNum(row.orders)}</td>
                   <td className="px-4 py-3.5 text-right font-medium text-slate-700">{formatVND(row.aov)}</td>
                   <td className="px-4 py-3.5 text-center">
                     <span className="font-medium text-slate-700">{row.cancelRate.toFixed(1)}%</span>
                   </td>
                   <td className="px-4 py-3.5 text-center">
                     <span className="font-medium text-slate-700">{row.refundRate.toFixed(1)}%</span>
                   </td>
                 </tr>
               ))}
             </tbody>
           </table>
         </div>
      </div>

    </div>
  )
}

function KpiCard({ title, value, diff, suffix = "", isNegativeGood = false, icon, iconBg, tooltip }: any) {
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
             {Math.abs(diff).toFixed(1)}{suffix}
           </div>
           <span className="text-[9px] text-slate-400 mt-0.5 whitespace-nowrap">so với kỳ trước</span>
        </div>
      </div>
    </div>
  )
}
