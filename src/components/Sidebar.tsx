import React from "react";
import { LayoutDashboard, ShoppingBag, PieChart as PieChartIcon, Target, Users, Settings, Database, FileJson, ChevronDown } from "lucide-react";
import { cn } from "../lib/utils";

const navItems = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Daily Report", icon: PieChartIcon },
  { name: "MT Performance", icon: Target },
  { name: "EC Performance", icon: ShoppingBag },
  { name: "Customer Cohort", icon: Users },
  { name: "Report Templates", icon: FileJson },
  { name: "Settings", icon: Settings },
];

export function Sidebar({ active, setActive }: { active: string, setActive: (s: string) => void }) {
  return (
    <aside className="w-64 bg-[#0a1128] flex-shrink-0 flex flex-col h-full border-r border-[#15234b]">
      <div className="p-6">
        <h1 className="text-xl font-bold text-white flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">A</div>
          FMCG AI Analyst
        </h1>
      </div>
      <nav className="flex-1 overflow-y-auto py-2">
        {navItems.map((item, idx) => {
          if (idx === 5) return (
            <div key="divider" className="px-5 mt-6 mb-3 uppercase text-[10px] font-bold text-slate-500 tracking-wider">Hệ thống</div>
          );
          return (
          <button
            key={item.name}
            onClick={() => setActive(item.name)}
            className={cn(
              "w-[calc(100%-24px)] mx-3 flex items-center px-3 py-3 text-sm transition-colors rounded-lg mb-1",
              active === item.name 
                ? "bg-blue-600 text-white font-medium shadow-sm" 
                : "text-slate-400 hover:text-white hover:bg-[#15234b]"
            )}
          >
            <item.icon className="w-4 h-4 mr-3 opacity-90 flex-shrink-0" />
            {item.name}
          </button>
        )})}
      </nav>
      <div className="p-4 border-t border-[#15234b]/50">
        <div className="flex items-center justify-between hover:bg-[#15234b] p-2 rounded-lg cursor-pointer transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-sm text-white font-bold">TV</div>
            <div className="text-xs text-left">
              <p className="text-white font-medium text-[13px]">Tuan Vu</p>
              <p className="text-slate-400 text-[11px] mt-0.5">Senior Analyst</p>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-500" />
        </div>
      </div>
    </aside>
  );
}
