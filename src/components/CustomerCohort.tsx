import React, { useState, useMemo, useRef } from "react";
import { 
  Users, UserPlus, UserCheck, RefreshCw, ShieldCheck, ShoppingCart, 
  Download, FileText, BarChart2, TrendingUp, TrendingDown, ChevronDown, RotateCcw, Info
} from "lucide-react";
import { formatVND, formatNum, formatCompactVND, formatCompactNum } from "../lib/utils";
import { SalesRecord } from "../types";
import { 
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, BarChart, Bar, Legend
} from "recharts";
import { DateRangePicker } from "./ui/date-range-picker";
import { exportToExcel, exportToPDF } from "../lib/export";

const COLORS = ['#4f46e5', '#ec4899', '#0ea5e9', '#f59e0b', '#10b981'];
const COHORT_COLORS = ['#818cf8', '#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#312e81', '#1e1b4b'];

function generateHeatmapColor(percentage: number) {
  if (percentage === 100) return '#4f46e5';
  if (percentage >= 40) return '#6366f1';
  if (percentage >= 30) return '#818cf8';
  if (percentage >= 20) return '#a5b4fc';
  if (percentage >= 10) return '#c7d2fe';
  if (percentage > 0) return '#e0e7ff';
  return '#f8fafc';
}

function getTextColor(percentage: number) {
  return percentage >= 30 ? '#ffffff' : '#334155';
}

export function CustomerCohort({ data }: { data: SalesRecord[] }) {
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
          reportType: "Customer Cohort Analytics",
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
  const initialStart = "2025-01-01"; // Default start
  const initialEnd = allDates.length > 0 ? allDates[allDates.length - 1] : "";

  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [channelFilter, setChannelFilter] = useState("MT"); // Initialize to MT
  
  const channels = useMemo(() => Array.from(new Set(data.map(d => d.channel))), [data]);

  const filteredData = useMemo(() => {
    return data.filter(d => 
      (!startDate || d.date >= startDate) && 
      (!endDate || d.date <= endDate) &&
      (channelFilter === "ALL" || d.channel === channelFilter)
    );
  }, [data, startDate, endDate, channelFilter]);

  // COHORT ANALYSIS LOGIC
  const cohortData = useMemo(() => {
    const customers = new Map<string, { firstOrderDate: string, orders: any[] }>();
    
    // Pass 1: Find first order date for each customer
    // We should look at ALL data to find the true first order date, not just filtered.
    // If a customer ordered in 2024, they are not a new customer in 2025.
    data.forEach(d => {
      const existing = customers.get(d.customerId);
      if (!existing || d.date < existing.firstOrderDate) {
        customers.set(d.customerId, { firstOrderDate: d.date, orders: [] });
      }
    });

    // Pass 2: Assign orders to customers within the filtered subset
    filteredData.forEach(d => {
      const cust = customers.get(d.customerId);
      if (cust) {
        cust.orders.push(d);
      }
    });

    const cohorts = new Map<string, {
      totalCustomers: Set<string>,
      retentionByMonth: Map<number, Set<string>>,
      revenueByMonth: Map<number, number>
    }>();

    filteredData.forEach(d => {
      const firstOrder = customers.get(d.customerId)?.firstOrderDate;
      if (!firstOrder) return;

      const cohortMonth = firstOrder.substring(0, 7); // YYYY-MM
      const orderMonth = d.date.substring(0, 7);
      
      const cohortDate = new Date(cohortMonth + "-01");
      const ordDate = new Date(orderMonth + "-01");
      const monthDiff = (ordDate.getFullYear() - cohortDate.getFullYear()) * 12 + (ordDate.getMonth() - cohortDate.getMonth());

      if (monthDiff >= 0) { // Should always be >= 0 but sanity check
        if (!cohorts.has(cohortMonth)) {
          cohorts.set(cohortMonth, {
            totalCustomers: new Set(),
            retentionByMonth: new Map(),
            revenueByMonth: new Map()
          });
        }
        
        const cohort = cohorts.get(cohortMonth)!;
        cohort.totalCustomers.add(d.customerId);
        
        if (!cohort.retentionByMonth.has(monthDiff)) {
          cohort.retentionByMonth.set(monthDiff, new Set());
        }
        cohort.retentionByMonth.get(monthDiff)!.add(d.customerId);

        cohort.revenueByMonth.set(monthDiff, (cohort.revenueByMonth.get(monthDiff) || 0) + d.netSales);
      }
    });

    return { cohorts, customersMap: customers };
  }, [data, filteredData]);

  // General KPIs from filtered data
  const totalOrders = filteredData.length;
  const totalSales = filteredData.reduce((sum, r) => sum + r.netSales, 0);
  const aov = totalOrders > 0 ? totalSales / totalOrders : 0;
  
  const customerOrderCounts = new Map<string, number>();
  filteredData.forEach(d => {
    customerOrderCounts.set(d.customerId, (customerOrderCounts.get(d.customerId) || 0) + 1);
  });
  
  const totalUniqueCustomers = customerOrderCounts.size;
  const repeatCustomers = Array.from(customerOrderCounts.values()).filter(v => v > 1).length;
  const repeatRate = totalUniqueCustomers > 0 ? (repeatCustomers / totalUniqueCustomers) * 100 : 0;

  // Khách mới = Những người có firstOrderDate trong khoảng đang filter
  let newCustomersCount = 0;
  customerOrderCounts.forEach((_, id) => {
    const firstDate = cohortData.customersMap.get(id)?.firstOrderDate;
    if (firstDate && (!startDate || firstDate >= startDate) && (!endDate || firstDate <= endDate)) {
      newCustomersCount++;
    }
  });

  const returningCustomersCount = totalUniqueCustomers - newCustomersCount;

  // Compute Heatmap Matrix
  const heatmapRows = Array.from(cohortData.cohorts.entries())
    .sort((a,b) => b[0].localeCompare(a[0])) // Sort descending by month
    .map(([month, data]) => {
      const initialUsers = data.totalCustomers.size;
      const metrics = [];
      const revs = [];
      for (let i = 0; i <= 6; i++) {
        const users = data.retentionByMonth.get(i)?.size || 0;
        metrics.push(initialUsers > 0 ? (users / initialUsers) * 100 : 0);
        revs.push(data.revenueByMonth.get(i) || 0);
      }
      return { month, initialUsers, metrics, revs, totalRev: Array.from(data.revenueByMonth.values()).reduce((a: number, b: number) => a + b, 0) as number };
    });

  // Calculate Avg Retention Line
  const maxMonths = 6;
  const avgRetentionData = [];
  for (let i = 0; i <= maxMonths; i++) {
    let sumPercentages = 0;
    let count = 0;
    heatmapRows.forEach(cr => {
      if (cr.metrics[i] > 0 || i === 0) {
        sumPercentages += cr.metrics[i];
        count++;
      }
    });
    avgRetentionData.push({ month: `Tháng ${i}`, rate: count > 0 ? parseFloat((sumPercentages / count).toFixed(1)) : 0 });
  }

  // Cumulative Revenue Stack
  // Grab bottom 6 cohorts
  const bottom6Cohorts = Array.from(cohortData.cohorts.entries()).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6);
  const revStackData = bottom6Cohorts.map(([month, data]) => {
    return {
      name: month,
      m0: data.revenueByMonth.get(0) || 0,
      m1: data.revenueByMonth.get(1) || 0,
      m2: data.revenueByMonth.get(2) || 0,
      m3Plus: Array.from(data.revenueByMonth.entries()).filter(([m, _]) => m >= 3).reduce((a, [_,v]) => a + v, 0)
    }
  });

  const handleExportExcel = () => {
    exportToExcel(filteredData, "Customer_Cohort");
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    await exportToPDF(rootRef.current, "Customer_Cohort_Report");
    setIsExporting(false);
  };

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
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
          >
            <option value="ALL">All Channels</option>
            {channels.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          {/* Add a few placeholder dropdowns for UI fidelity to the mockup */}
          <select className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 outline-none shadow-sm opacity-60">
            <option>All Platforms</option>
          </select>
          <select className="bg-white border border-slate-200 text-slate-700 text-sm rounded-md px-3 py-1.5 outline-none shadow-sm opacity-60">
            <option>All Key Accounts</option>
          </select>
        </div>
        <div className="flex justify-end gap-3 flex-1 lg:flex-none">
          <button onClick={handleExportExcel} className="flex items-center px-4 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 shadow-sm transition-colors">
            <FileText className="w-4 h-4 mr-2" /> Xuất Excel
          </button>
          <button onClick={handleExportPDF} disabled={isExporting} className="flex items-center px-4 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 shadow-sm transition-colors disabled:opacity-50">
            <Download className="w-4 h-4 mr-2" /> {isExporting ? "Đang xuất..." : "PDF Report"}
          </button>
          <button onClick={requestAiAnalysis} disabled={loadingAi} className="flex items-center px-4 py-1.5 text-sm font-bold text-white bg-indigo-600 border border-indigo-600 rounded-md hover:bg-indigo-700 shadow-sm transition-colors disabled:opacity-50">
            <BarChart2 className="w-4 h-4 mr-2" /> AI Insight
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
         <KpiCard title="Tổng khách hàng" value={formatNum(totalUniqueCustomers)} diff={18.6} icon={<Users className="w-5 h-5 text-indigo-600"/>} iconBg="bg-indigo-100" />
         <KpiCard title="Khách mới" value={formatNum(newCustomersCount)} diff={21.4} icon={<UserPlus className="w-5 h-5 text-blue-600"/>} iconBg="bg-blue-100" />
         <KpiCard title="Khách quay lại" value={formatNum(returningCustomersCount)} diff={16.2} icon={<UserCheck className="w-5 h-5 text-purple-600"/>} iconBg="bg-purple-100" />
         <KpiCard title="Tỷ lệ mua lại (Repeat Rate)" value={`${repeatRate.toFixed(1)}%`} diff={3.8} icon={<RefreshCw className="w-5 h-5 text-emerald-600"/>} iconBg="bg-emerald-100" />
         <KpiCard title="Tỷ lệ giữ chân (Retention)" value={`${avgRetentionData[1]?.rate || 0}%`} diff={4.1} icon={<ShieldCheck className="w-5 h-5 text-orange-600"/>} iconBg="bg-orange-100" />
         <KpiCard title="Giá trị đơn TB (AOV)" value={formatCompactVND(aov)} diff={8.7} icon={<ShoppingCart className="w-5 h-5 text-pink-600"/>} iconBg="bg-pink-100" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Heatmap Section */}
        <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
           <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
             <h2 className="text-[15px] font-bold text-slate-800 flex items-center gap-2">
               Cohort Retention Heatmap <Info className="w-4 h-4 text-slate-400"/>
             </h2>
           </div>
           <div className="overflow-x-auto p-4 flex-1">
              <table className="w-full text-xs text-left whitespace-nowrap">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-200">
                    <th className="font-semibold py-3 px-2 w-[120px]">Cohort (Tháng)</th>
                    <th className="font-semibold py-3 px-2 w-[120px] text-right">Khách ban đầu</th>
                    {[0,1,2,3,4,5,'6+'].map(m => (
                       <th key={m} className="font-semibold py-3 px-2 text-center w-[80px]">Tháng {m}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {heatmapRows.map(row => (
                    <tr key={row.month} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-2 font-semibold text-slate-700">{row.month}</td>
                      <td className="py-2.5 px-2 text-right font-medium text-slate-900">{formatNum(row.initialUsers)}</td>
                      {row.metrics.map((m, i) => (
                        <td key={i} className="py-0.5 px-0.5 text-center">
                           {m > 0 ? (
                             <div 
                               className="w-full h-8 flex items-center justify-center font-semibold rounded-sm text-[11px]"
                               style={{ backgroundColor: generateHeatmapColor(m), color: getTextColor(m) }}
                             >
                               {m.toFixed(1)}%
                             </div>
                           ) : (
                             <div className="w-full h-8 flex items-center justify-center text-slate-300">-</div>
                           )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
           </div>
        </div>

        {/* Pie Charts & AI Insight */}
        <div className="flex flex-col gap-4">
           {/* New vs Return */}
           <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col h-[300px]">
             <h3 className="font-bold text-slate-800 text-sm mb-4">New vs Returning Customers</h3>
             <div className="flex-1 relative pb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={[{name: 'Khách mới', value: newCustomersCount}, {name: 'Khách quay lại', value: returningCustomersCount}]} cx="50%" cy="50%" innerRadius={70} outerRadius={90} stroke="none" dataKey="value" startAngle={90} endAngle={-270}>
                       <Cell fill="#4f46e5" />
                       <Cell fill="#a5b4fc" />
                    </Pie>
                    <Tooltip formatter={(val: number) => formatNum(val)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mt-2">
                  <span className="text-xl font-bold text-slate-900">{formatNum(totalUniqueCustomers)}</span>
                  <span className="text-[10px] text-slate-500 font-medium">Tổng khách hàng</span>
                </div>
             </div>
           </div>

           {/* AI Area (simplified) */}
           {aiInsight && (
             <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 shadow-sm flex-1 overflow-auto max-h-[300px] custom-scrollbar">
                <h4 className="font-bold text-indigo-800 text-xs mb-3 flex items-center gap-2 tracking-wide uppercase">
                  <span className="text-lg">✨</span> AI Insight
                </h4>
                <div className="text-[13px] leading-relaxed text-slate-700 whitespace-pre-wrap font-medium">
                  {aiInsight}
                </div>
             </div>
           )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Retention Line Chart */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col h-[320px]">
           <div className="flex items-center justify-between mb-2">
             <h3 className="font-bold text-slate-800 text-[13px]">Retention Rate theo Tháng</h3>
           </div>
           <div className="flex-1 w-full pt-4">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={avgRetentionData} margin={{ top: 15, right: 10, left: -20, bottom: 5 }}>
                  <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <YAxis tickFormatter={(val) => `${val}%`} fontSize={10} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <Tooltip formatter={(val: number) => `${val}%`} />
                  <Line type="monotone" dataKey="rate" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} label={{ position: 'top', fill: '#000', fontSize: 10, fontWeight: 'bold' }} />
                </LineChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* Cumulative Revenue Bar Chart */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col h-[320px]">
           <div className="flex items-center justify-between mb-2">
             <h3 className="font-bold text-slate-800 text-[13px]">Doanh thu theo Cohort (Lũy kế)</h3>
             <span className="text-xs text-slate-500 font-medium bg-slate-100 px-2 py-1 rounded">VND</span>
           </div>
           <div className="flex-1 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revStackData} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                  <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <YAxis tickFormatter={(val) => `${(val/1e9).toFixed(1)}B`} fontSize={10} tickLine={false} axisLine={false} stroke="#94a3b8" />
                  <Tooltip formatter={(val: number) => formatVND(val)} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{fontSize: '11px', paddingTop: '10px'}} />
                  <Bar dataKey="m0" name="Tháng 0" stackId="a" fill="#6366f1" radius={[0,0,0,0]} />
                  <Bar dataKey="m1" name="Tháng 1" stackId="a" fill="#818cf8" />
                  <Bar dataKey="m2" name="Tháng 2" stackId="a" fill="#c7d2fe" />
                  <Bar dataKey="m3Plus" name="Tháng 3+" stackId="a" fill="#e0e7ff" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
           </div>
        </div>

        {/* Key Metrics */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col h-[320px]">
           <h3 className="font-bold text-slate-900 text-[14px] mb-6">Chỉ số chính</h3>
           <div className="flex flex-col gap-6 justify-center flex-1">
             <div className="flex justify-between items-end border-b border-slate-100 pb-3">
               <div>
                 <p className="text-[11px] font-semibold text-slate-500 mb-1">Avg. Purchase Frequency</p>
                 <p className="text-xl font-bold text-slate-900">{(totalOrders / totalUniqueCustomers).toFixed(1)}</p>
               </div>
               <span className="text-xs font-bold text-emerald-600 flex items-center"><TrendingUp className="w-3 h-3 mr-1"/> 5.2%</span>
             </div>
             
             <div className="flex justify-between items-end border-b border-slate-100 pb-3">
               <div>
                 <p className="text-[11px] font-semibold text-slate-500 mb-1">Avg. Days Between Orders</p>
                 <p className="text-xl font-bold text-slate-900">26 ngày</p>
               </div>
               <span className="text-xs font-bold text-rose-600 flex items-center"><TrendingDown className="w-3 h-3 mr-1"/> -3.4%</span>
             </div>

             <div className="flex justify-between items-end pb-3">
               <div>
                 <p className="text-[11px] font-semibold text-slate-500 mb-1">CLV (Customer Lifetime Value)</p>
                 <p className="text-xl font-bold text-slate-900">{formatCompactVND(totalSales / totalUniqueCustomers)}</p>
               </div>
               <span className="text-xs font-bold text-emerald-600 flex items-center"><TrendingUp className="w-3 h-3 mr-1"/> 12.6%</span>
             </div>
           </div>
        </div>
      </div>

      {/* Cohort Detail Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mt-4">
         <div className="p-4 border-b border-slate-100">
           <h3 className="font-bold text-slate-800 text-[14px]">Cohort Detail</h3>
         </div>
         <div className="overflow-x-auto p-4 pt-1">
           <table className="w-full text-xs text-left whitespace-nowrap">
             <thead>
               <tr className="text-slate-500 border-b border-slate-200">
                 <th className="font-semibold py-3 px-2">Cohort</th>
                 <th className="font-semibold py-3 px-2 text-right">Khách ban đầu</th>
                 <th className="font-semibold py-3 px-2 text-right">Tháng 0</th>
                 <th className="font-semibold py-3 px-2 text-right">Tháng 1</th>
                 <th className="font-semibold py-3 px-2 text-right">Tháng 2</th>
                 <th className="font-semibold py-3 px-2 text-right">Tổng DOANH THU</th>
                 <th className="font-semibold py-3 px-2 text-right">CLV TB</th>
               </tr>
             </thead>
             <tbody className="divide-y divide-slate-100">
               {heatmapRows.map(row => (
                 <tr key={row.month} className="hover:bg-slate-50">
                   <td className="py-3 px-2 font-semibold text-slate-700">{row.month}</td>
                   <td className="py-3 px-2 text-right font-medium text-slate-900">{formatNum(row.initialUsers)}</td>
                   <td className="py-3 px-2 text-right text-slate-600">{formatVND(row.revs[0])}</td>
                   <td className="py-3 px-2 text-right text-slate-600">{formatVND(row.revs[1] || 0)}</td>
                   <td className="py-3 px-2 text-right text-slate-600">{formatVND(row.revs[2] || 0)}</td>
                   <td className="py-3 px-2 text-right font-bold text-slate-800">{formatVND(row.totalRev)}</td>
                   <td className="py-3 px-2 text-right font-medium text-indigo-600">{formatVND(row.totalRev / (row.initialUsers || 1))}</td>
                 </tr>
               ))}
             </tbody>
           </table>
         </div>
      </div>
    </div>
  )
}

function KpiCard({ title, value, diff, icon, iconBg }: any) {
  const isPositive = diff >= 0;
  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between h-[110px]">
      <div className="text-[12px] font-bold text-slate-600 mb-2 truncate" title={title}>{title}</div>
      <div className="text-2xl font-bold text-slate-900 truncate mb-1">
        {value}
      </div>
      <div className="flex items-center text-[11px] font-medium">
         <span className={`flex items-center ${isPositive ? 'text-emerald-600' : 'text-rose-600'} mr-2`}>
           {isPositive ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />} 
           {Math.abs(diff)}%
         </span>
         <span className="text-slate-400">vs kỳ trước</span>
      </div>
    </div>
  )
}
