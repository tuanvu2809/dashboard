import React, { useState, useMemo, useRef } from "react";
import { RefreshCw, Download, FileText, BarChart2, PieChart as PieChartIcon, ShoppingBag, Target, Users, ShoppingCart, Info, TrendingUp, Calendar, Filter, MoreHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Button } from "./ui/card";
import { formatVND, formatNum, formatCompactVND } from "../lib/utils";
import { SalesRecord } from "../types";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";
import { motion } from "motion/react";
import { DateRangePicker } from "./ui/date-range-picker";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import { toPng } from "html-to-image";

const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed'];

export function Dashboard({ data }: { data: SalesRecord[] }) {
  const [aiInsight, setAiInsight] = React.useState<string | null>(null);
  const [loadingAi, setLoadingAi] = React.useState(false);
  const dashboardRef = useRef<HTMLDivElement>(null);

  // Determine global min and max dates
  const allDates = useMemo(() => data.map(d => d.date).sort(), [data]);
  const initialStart = allDates.length > 0 ? allDates[0] : "";
  const initialEnd = allDates.length > 0 ? allDates[allDates.length - 1] : "";

  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [keyAccountFilter, setKeyAccountFilter] = useState("ALL");
  const [brandFilter, setBrandFilter] = useState("ALL");
  const [platformFilter, setPlatformFilter] = useState("ALL");
  const [skuFilter, setSkuFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const channels = useMemo(() => Array.from(new Set(data.map(d => d.channel))), [data]);
  const keyAccounts = useMemo(() => Array.from(new Set(data.map(d => d.keyAccount).filter(Boolean))), [data]);
  const brands = useMemo(() => Array.from(new Set(data.map(d => d.brand))), [data]);
  const platforms = useMemo(() => Array.from(new Set(data.map(d => d.platform).filter(Boolean))), [data]);
  const skus = useMemo(() => Array.from(new Set(data.map(d => d.sku))), [data]);

  // Filtered data
  const filteredData = useMemo(() => {
    return data.filter(d => 
      (!startDate || d.date >= startDate) && 
      (!endDate || d.date <= endDate) &&
      (channelFilter === "ALL" || d.channel === channelFilter) &&
      (keyAccountFilter === "ALL" || d.keyAccount === keyAccountFilter) &&
      (brandFilter === "ALL" || d.brand === brandFilter) &&
      (platformFilter === "ALL" || d.platform === platformFilter) &&
      (skuFilter === "ALL" || d.sku === skuFilter)
    );
  }, [data, startDate, endDate, channelFilter, keyAccountFilter, brandFilter, platformFilter, skuFilter]);

  // Aggregations
  const totalNetSales = filteredData.reduce((sum, row) => sum + row.netSales, 0);
  const totalTarget = filteredData.reduce((sum, row) => sum + row.target, 0);
  const totalOrders = filteredData.length;
  
  const achievement = totalTarget > 0 ? (totalNetSales / totalTarget) * 100 : 0;

  // Cohort & Repeat Customers
  const customerOrderCounts = useMemo(() => {
    const counts: Record<string, Set<string>> = {};
    filteredData.forEach(row => {
      if (!counts[row.customerId]) counts[row.customerId] = new Set();
      counts[row.customerId].add(row.orderId);
    });
    return counts;
  }, [filteredData]);

  const uniqueCustomersCount = Object.keys(customerOrderCounts).length;
  const repeatCustomersCount = (Object.values(customerOrderCounts) as Set<string>[]).filter(orders => orders.size > 1).length;
  const repeatRate = uniqueCustomersCount > 0 ? (repeatCustomersCount / uniqueCustomersCount) * 100 : 0;

  // Group by channel
  const byChannel = filteredData.reduce((acc, row) => {
    acc[row.channel] = (acc[row.channel] || 0) + row.netSales;
    return acc;
  }, {} as Record<string, number>);

  const pieData = Object.keys(byChannel).map(key => ({ name: key, value: byChannel[key] }));

  // Trend by date
  const byDateMap = filteredData.reduce((acc, row) => {
    if (!acc[row.date]) acc[row.date] = { date: row.date, sales: 0, target: 0 };
    acc[row.date].sales += row.netSales;
    acc[row.date].target += row.target;
    return acc;
  }, {} as Record<string, {date: string, sales: number, target: number}>);
  
  const trendData = (Object.values(byDateMap) as {date: string, sales: number, target: number}[]).sort((a, b) => a.date.localeCompare(b.date)).slice(-14); // last 14 days

  // Top SKUs
  const bySku = filteredData.reduce((acc, row) => {
    if (!acc[row.productName]) acc[row.productName] = 0;
    acc[row.productName] += row.netSales;
    return acc;
  }, {} as Record<string, number>);

  const topSkus = Object.keys(bySku).map(k => ({ name: k, sales: bySku[k] }))
    .sort((a, b) => b.sales - a.sales).slice(0, 5);

  const requestAiAnalysis = async () => {
    setLoadingAi(true);
    setAiInsight(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType: "Executive Overview & Retention",
          dataContext: {
            totalNetSales,
            totalTarget,
            achievement: achievement.toFixed(1) + "%",
            repeatCustomerRate: repeatRate.toFixed(1) + "%",
            uniqueCustomers: uniqueCustomersCount,
            repeatCustomers: repeatCustomersCount,
            channels: byChannel,
            topSkus: topSkus
          }
        })
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Server error: ${res.status}`);
      }
      setAiInsight(json.result);
    } catch (e: any) {
      console.error(e);
      setAiInsight(`Lỗi khi tải AI Insight: ${e.message}`);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    // 1. Raw Data
    const rawWs = XLSX.utils.json_to_sheet(filteredData);
    XLSX.utils.book_append_sheet(wb, rawWs, "Raw Data");

    // 2. KPIs
    const kpiWs = XLSX.utils.json_to_sheet([
      { Metric: "Total Net Sales", Value: totalNetSales },
      { Metric: "Total Orders", Value: totalOrders },
      { Metric: "Target Achievement %", Value: achievement.toFixed(2) },
      { Metric: "Repeat Rate %", Value: repeatRate.toFixed(2) }
    ]);
    XLSX.utils.book_append_sheet(wb, kpiWs, "KPIs");

    // 3. Trend by Date
    const trendWs = XLSX.utils.json_to_sheet(trendData);
    XLSX.utils.book_append_sheet(wb, trendWs, "Trend by Date");

    // 4. By Channel
    const channelWs = XLSX.utils.json_to_sheet(pieData);
    XLSX.utils.book_append_sheet(wb, channelWs, "Sales by Channel");

    // 5. Top SKUs
    const skuWs = XLSX.utils.json_to_sheet(topSkus);
    XLSX.utils.book_append_sheet(wb, skuWs, "Top SKUs");

    XLSX.writeFile(wb, "Dashboard_Report.xlsx");
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExportPDF = async () => {
    if (!dashboardRef.current) return;
    try {
      setIsExporting(true);
      
      // Delay to let React render the expanded DOM
      await new Promise(resolve => setTimeout(resolve, 300));

      const dataUrl = await toPng(dashboardRef.current, { cacheBust: true, pixelRatio: 2, backgroundColor: "#f8fafc" });
      
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgProps = pdf.getImageProperties(dataUrl);
      const imgHeightInPdf = (imgProps.height * pdfWidth) / imgProps.width;
      
      let heightLeft = imgHeightInPdf;
      let position = 0;
      
      pdf.addImage(dataUrl, "PNG", 0, position, pdfWidth, imgHeightInPdf);
      heightLeft -= pdfHeight;
      
      while (heightLeft > 0) {
        position = position - pdfHeight;
        pdf.addPage();
        pdf.addImage(dataUrl, "PNG", 0, position, pdfWidth, imgHeightInPdf);
        heightLeft -= pdfHeight;
      }
      
      pdf.save("FMCG_Sales_Report.pdf");
    } catch (e) {
      console.error("PDF export failed", e);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6" ref={dashboardRef}>
      
      {/* Print-Only Custom Header */}
      <div className="hidden print:block mb-8">
        <h1 className="text-3xl font-bold text-slate-900 mb-1">Sales Analysis Report</h1>
        <p className="text-slate-500">Executive Level Digest - FMCG Sales Analyst AI</p>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0 print-hidden mb-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
            <BarChart2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-gray-900 leading-tight">Tổng quan kinh doanh</h2>
            <p className="text-sm text-gray-500">Phân tích hiệu suất Đa Kênh (MT & EC)</p>
          </div>
        </div>
        <div className="flex space-x-3">
          <Button variant="outline" className="text-slate-600 border-slate-200 bg-white" onClick={handleExportExcel} disabled={isExporting}>
            <FileText className="w-4 h-4 mr-2" /> Export Excel
          </Button>
          <Button variant="outline" className="text-slate-600 border-slate-200 bg-white" onClick={handleExportPDF} disabled={isExporting}>
            <Download className="w-4 h-4 mr-2" /> {isExporting ? "Đang xuất..." : "PDF Report"}
          </Button>
        </div>
      </div>
      
      <div className="flex flex-wrap items-center justify-between gap-4 print-hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-md py-1.5 px-3 flex items-center shadow-sm">
            <Calendar className="w-4 h-4 text-slate-400 mr-2" />
            <DateRangePicker 
              startDate={startDate} 
              endDate={endDate} 
              onChange={(s, e) => { setStartDate(s); setEndDate(e); }} 
            />
          </div>
          <select 
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-sm min-w-[150px]"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
          >
            <option value="ALL">All Channels</option>
            {channels.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select 
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-sm min-w-[150px]"
            value={keyAccountFilter}
            onChange={(e) => setKeyAccountFilter(e.target.value)}
          >
            <option value="ALL">All Key Accounts</option>
            {keyAccounts.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
          <select 
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-sm min-w-[150px]"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="ALL">All Brands</option>
            {brands.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <Button 
          variant={showAdvancedFilters ? "default" : "outline"}
          className={showAdvancedFilters ? "bg-blue-600 text-white shadow-sm" : "bg-white shadow-sm border-slate-200 text-slate-600"}
          onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
        >
          <Filter className="w-4 h-4 mr-2"/> Bộ lọc nâng cao
        </Button>
      </div>

      {showAdvancedFilters && (
        <motion.div 
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          className="flex flex-wrap items-center gap-3 print-hidden bg-slate-50 p-3 rounded-lg border border-slate-200"
        >
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mr-2">
            Thêm bộ lọc:
          </div>
          <select 
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-sm min-w-[150px]"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
          >
            <option value="ALL">All Platforms</option>
            {platforms.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <select 
            className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-sm min-w-[150px]"
            value={skuFilter}
            onChange={(e) => setSkuFilter(e.target.value)}
          >
            <option value="ALL">All SKUs</option>
            {skus.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <Button 
             variant="ghost" 
             className="text-slate-500 hover:text-slate-700 h-8 px-2"
             onClick={() => {
                setChannelFilter("ALL");
                setKeyAccountFilter("ALL");
                setBrandFilter("ALL");
                setPlatformFilter("ALL");
                setSkuFilter("ALL");
             }}
          >
             Xóa bộ lọc
          </Button>
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Net Sales */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between min-w-0 h-[130px]" title="Tổng doanh thu thuần của các kênh">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1">
               <p className="text-[11px] text-slate-600 uppercase font-bold tracking-wider">Net Sales</p>
               <Info className="w-3 h-3 text-slate-400" />
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div className="text-xl xl:text-2xl font-bold text-slate-900 truncate w-full">
              {formatCompactVND(totalNetSales)}
            </div>
            <div className="flex flex-col items-end shrink-0 ml-2">
               <div className="flex items-center text-emerald-600 text-xs font-bold">
                 <TrendingUp className="w-3 h-3 mr-1" /> 12.4%
               </div>
               <span className="text-[10px] text-slate-400">vs kỳ trước</span>
            </div>
          </div>
        </div>
        
        {/* Target Achv */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between min-w-0 h-[130px]" title="Tỷ lệ hoàn thành doanh thu mục tiêu của toàn tổng">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1">
               <p className="text-[11px] text-slate-600 uppercase font-bold tracking-wider">Target Achv.</p>
            </div>
          </div>
          <div className="flex flex-col mt-auto">
             <div className="flex flex-row justify-between items-end mb-2">
                <div className="text-xl xl:text-2xl font-bold text-slate-900">
                  {achievement.toFixed(1)}%
                </div>
                <div className="flex flex-col items-end shrink-0">
                   <div className="flex items-center text-emerald-600 text-xs font-bold">
                     <TrendingUp className="w-3 h-3 mr-1" /> 8.6%
                   </div>
                   <span className="text-[10px] text-slate-400">vs kỳ trước</span>
                </div>
             </div>
             <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden shrink-0">
               <div className="bg-blue-600 h-full transition-all duration-500 rounded-full" style={{ width: `${Math.min(achievement, 100)}%` }}></div>
             </div>
          </div>
        </div>

        {/* Repeat Rate */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between min-w-0 h-[130px]" title="Tỷ lệ khách hàng quay lại mua hàng từ lần 2">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1">
               <p className="text-[11px] text-slate-600 uppercase font-bold tracking-wider">Repeat Rate</p>
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div className="text-xl xl:text-2xl font-bold text-slate-900">
              {repeatRate.toFixed(1)}%
            </div>
            <div className="flex flex-col items-end shrink-0 ml-2">
               <div className="flex items-center text-emerald-600 text-xs font-bold">
                 <TrendingUp className="w-3 h-3 mr-1" /> 2.1%
               </div>
               <span className="text-[10px] text-slate-400">vs kỳ trước</span>
            </div>
          </div>
        </div>

        {/* Total Orders */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between min-w-0 h-[130px]" title="Tổng số lượng đơn hàng trên tất cả các kênh">
           <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1">
               <p className="text-[11px] text-slate-600 uppercase font-bold tracking-wider">Total Orders</p>
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div className="text-xl xl:text-2xl font-bold text-slate-900">
              {formatNum(totalOrders)}
            </div>
            <div className="flex flex-col items-end shrink-0 ml-2">
               <div className="flex items-center text-emerald-600 text-xs font-bold">
                 <TrendingUp className="w-3 h-3 mr-1" /> 15.8%
               </div>
               <span className="text-[10px] text-slate-400">vs kỳ trước</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
        <Card className="lg:col-span-2 shadow-sm rounded-xl border-slate-200">
          <div className="flex items-center justify-between p-4 pb-0">
            <h3 className="font-bold text-slate-800 text-sm">Sales Trend (14 ngày gần nhất)</h3>
            <div className="flex items-center gap-2">
               <div className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-600 flex items-center hover:bg-slate-50 cursor-pointer shadow-sm">
                 14 ngày gần nhất <Calendar className="w-3 h-3 ml-2" />
               </div>
               <button className="p-1.5 bg-white border border-slate-200 rounded-md text-slate-500 hover:bg-slate-50 shadow-sm">
                 <MoreHorizontal className="w-4 h-4" />
               </button>
            </div>
          </div>
          <CardContent className="pt-2">
            <div className="h-[250px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <YAxis tickFormatter={(val) => `${val / 1000000}M`} fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <Tooltip formatter={(val: number) => formatVND(val)} />
                  <Line type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={3} name="Net Sales" dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="target" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 5" name="Target" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        
        <Card className="shadow-sm rounded-xl border-slate-200">
          <div className="flex items-center p-4 pb-0">
            <h3 className="font-bold text-slate-800 text-sm mr-1">Channel Mix</h3>
            <Info className="w-3 h-3 text-slate-400" />
          </div>
          <CardContent className="p-4 flex flex-col xl:flex-row items-center justify-center gap-4 h-[270px]">
             <div className="relative w-[180px] h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                   <PieChart>
                     <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={85} stroke="none" dataKey="value">
                        {pieData.map((entry, index) => <Cell key={entry.name} fill={entry.name.toLowerCase().includes('ec') || entry.name.toLowerCase().includes('ecom') ? '#2563eb' : (entry.name.toLowerCase().includes('mt') || entry.name.toLowerCase().includes('modern trade') ? '#16a34a' : COLORS[index % COLORS.length])} />)}
                     </Pie>
                     <Tooltip formatter={(val: number) => formatVND(val)} />
                   </PieChart>
                </ResponsiveContainer>
                {/* Center text */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl xl:text-2xl font-bold text-slate-900">{formatNum(totalOrders)}</span>
                  <span className="text-[10px] text-slate-500 tracking-wide mt-0.5">Tổng đơn hàng</span>
                </div>
             </div>
             
             <div className="flex flex-col gap-4 w-full xl:w-auto flex-1 justify-center pl-2">
                {pieData.map((entry, index) => (
                   <div key={entry.name} className="flex flex-col">
                      <div className="flex items-center justify-between text-sm mb-1">
                        <div className="flex items-center font-semibold text-slate-700">
                           <div className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: entry.name.toLowerCase().includes('ec') || entry.name.toLowerCase().includes('ecom') ? '#2563eb' : (entry.name.toLowerCase().includes('mt') || entry.name.toLowerCase().includes('modern trade') ? '#16a34a' : COLORS[index % COLORS.length])}}></div>
                           {entry.name}
                        </div>
                        <span className="font-bold text-slate-900">
                          {totalNetSales > 0 ? ((entry.value / totalNetSales) * 100).toFixed(1) : 0}%
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 ml-4 border-b border-slate-100 pb-2">
                        {formatNum(Math.round((entry.value / totalNetSales) * totalOrders))} đơn hàng
                      </div>
                   </div>
                ))}
             </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Gemini Insights */}
        <div className={`bg-[#0b1426] text-slate-200 rounded-xl shadow-md p-5 flex flex-col border border-blue-900/50 print:bg-white print:text-slate-900 print:shadow-none print:border-slate-200 print:col-span-2 ${isExporting ? 'h-auto overflow-visible' : 'min-h-[300px]'}`}>
          <div className="flex items-center justify-between gap-2 mb-4 pb-4 border-b border-blue-900/40 print-hidden">
             <div className="flex items-center gap-2 text-blue-400">
               <span className="text-xl">✨</span>
               <h3 className="text-[13px] font-bold uppercase tracking-widest text-blue-200">Gemini AI Analyst Insights</h3>
             </div>
             <Button size="sm" onClick={requestAiAnalysis} disabled={loadingAi} className="bg-blue-600 text-white hover:bg-blue-700 print-hidden rounded-md px-4 font-semibold text-xs h-8">
                 {loadingAi ? <RefreshCw className="w-3 h-3 animate-spin mr-1.5" /> : <BarChart2 className="w-3 h-3 mr-1.5" />}
                 Phân tích
             </Button>
          </div>
          
          <div className="hidden print:flex items-center gap-2 mb-4 text-slate-900 border-b border-slate-200 pb-4">
             <span className="text-blue-600 text-xl">✨</span>
             <h3 className="font-bold text-lg uppercase tracking-wider">AI Comprehensive Analysis</h3>
          </div>

          <div className={isExporting ? "text-[13px] leading-relaxed pr-2 print:text-sm print:text-slate-800" : "flex-1 overflow-y-auto text-[13px] leading-relaxed pr-2"}>
            {aiInsight ? (
              <div className="space-y-4 whitespace-pre-wrap text-slate-300 print:text-slate-800 leading-relaxed text-sm">
                {aiInsight}
              </div>
            ) : (
              <div className="text-center text-blue-300/40 py-12 border border-dashed border-blue-900/50 rounded-lg flex items-center justify-center h-full bg-[#0d182e] print-hidden text-sm">
                Nhấn "Phân tích" để AI đọc dữ liệu và đưa ra nhận xét chuyên sâu.
              </div>
            )}
          </div>
        </div>

        {/* Top SKU Performance */}
        <Card className="shadow-sm rounded-xl border-slate-200 flex flex-col">
           <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 shadow-sm text-sm">Top SKU Performance</h3>
            <span className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer">Xem tất cả</span>
          </div>
          <CardContent className="p-0 flex-1 overflow-y-auto">
            <div className="space-y-0 text-sm">
              {topSkus.map((sku, index) => {
                 let rankClass = "bg-slate-50 text-slate-500";
                 if (index === 0) rankClass = "bg-[#bfdbfe] text-blue-700";
                 if (index === 1) rankClass = "bg-slate-100 text-slate-700";
                 if (index === 2) rankClass = "bg-slate-50 text-slate-700";
                 
                 return (
                  <div key={sku.name} className="flex items-center justify-between py-3 px-5 border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded flex items-center justify-center text-[11px] font-bold ${rankClass}`}>
                         {index + 1}
                      </div>
                      <span className="font-medium text-slate-700 truncate max-w-[200px]" title={sku.name}>{sku.name}</span>
                    </div>
                    <span className="font-semibold text-blue-600">{formatVND(sku.sales)}</span>
                  </div>
                )
              })}
              {topSkus.length === 0 && (
                <div className="p-5 text-center text-slate-400 text-sm py-12">Không có dữ liệu SKU</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
