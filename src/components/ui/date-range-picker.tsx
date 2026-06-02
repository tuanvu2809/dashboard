import React from "react";
import { cn } from "../../lib/utils";

export interface DateRangePickerProps {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
  className?: string;
}

export function DateRangePicker({ startDate, endDate, onChange, className }: DateRangePickerProps) {
  return (
    <div className={cn("flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-md border border-slate-200", className)}>
      <span className="text-slate-500 text-sm">📅</span>
      <input 
        type="date" 
        value={startDate}
        onChange={(e) => onChange(e.target.value, endDate)}
        className="text-sm border-none bg-transparent font-medium outline-none text-slate-600 focus:text-slate-900 cursor-pointer"
      />
      <span className="text-slate-400 text-xs">-</span>
      <input 
        type="date" 
        value={endDate}
        onChange={(e) => onChange(startDate, e.target.value)}
        className="text-sm border-none bg-transparent font-medium outline-none text-slate-600 focus:text-slate-900 cursor-pointer"
      />
    </div>
  );
}
