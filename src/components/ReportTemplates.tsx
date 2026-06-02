import React, { useState } from "react";
import { ReportTemplate } from "../types";
import { Button } from "./ui/card";
import { Plus, Download, Upload, PenLine, Check } from "lucide-react";

export function ReportTemplates() {
  const [templates, setTemplates] = useState<ReportTemplate[]>([
    {
      report_id: "rep_001",
      report_name: "Daily Sales Tracker",
      report_type: "daily",
      required_fields: ["date", "netSales", "target"],
      metrics: ["netSales", "achievement", "dod_growth"],
      dimensions: ["channel", "keyAccount"],
      filters: ["date_range"],
      chart_types: ["line_chart", "bar_chart"],
      ai_prompt: "Phân tích doanh số hàng ngày, chú ý các kênh không đạt target và đưa ra dự báo 3 ngày tới.",
      export_format: ["pdf", "excel"]
    }
  ]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState<string>("");

  const handleDownload = (template: ReportTemplate) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(template, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${template.report_id}.json`);
    document.body.appendChild(downloadAnchorNode); 
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = JSON.parse(e.target?.result as string);
        if (json.report_id && json.report_name) {
           setTemplates(prev => {
             const exists = prev.findIndex(t => t.report_id === json.report_id);
             if (exists >= 0) {
               const next = [...prev];
               next[exists] = json;
               return next;
             }
             return [...prev, json];
           });
        } else {
            alert("JSON không đúng cấu trúc (thiếu report_id hoặc report_name)");
        }
      } catch (err) {
        alert("Invalid JSON format");
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleEdit = (template: ReportTemplate) => {
    setEditingId(template.report_id);
    setEditContent(JSON.stringify(template, null, 2));
  };

  const handleSave = (id: string) => {
    try {
      const updated = JSON.parse(editContent);
      setTemplates(prev => prev.map(t => t.report_id === id ? updated : t));
      setEditingId(null);
    } catch (err) {
      alert("Invalid JSON format");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-sm font-bold tracking-wide uppercase text-slate-800">Report Template Engine</h2>
          <p className="text-xs text-slate-500">Quản lý cấu trúc báo cáo tự động bằng JSON</p>
        </div>
        <div className="flex gap-2">
           <label className="cursor-pointer">
             <span className="inline-flex items-center justify-center whitespace-nowrap rounded font-semibold transition-colors bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm px-3 py-1.5 text-xs">
               <Upload className="w-3 h-3 mr-1.5" /> Import
             </span>
             <input type="file" accept=".json" className="hidden" onChange={handleImport} />
           </label>
           <Button><Plus className="w-3 h-3 mr-1.5" /> Tạo Mới</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {templates.map(template => (
          <div key={template.report_id} className="bg-white rounded-lg border border-slate-200 shadow-sm flex flex-col">
            <div className="flex items-center justify-between p-3 border-b border-slate-100 bg-slate-50 rounded-t-lg">
              <h3 className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <span className="w-2 h-4 bg-indigo-500 rounded-sm"></span> {template.report_name}
              </h3>
              <div className="flex gap-2">
                {editingId === template.report_id ? (
                   <>
                     <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Hủy</Button>
                     <Button size="sm" onClick={() => handleSave(template.report_id)}><Check className="w-3 h-3 mr-1" /> Lưu</Button>
                   </>
                ) : (
                   <>
                     <Button size="sm" variant="outline" onClick={() => handleEdit(template)}><PenLine className="w-3 h-3 mr-1" /> Sửa</Button>
                     <Button size="sm" variant="outline" onClick={() => handleDownload(template)}><Download className="w-3 h-3 mr-1" /> Tải về</Button>
                   </>
                )}
              </div>
            </div>
            <div className="p-0 flex-1">
              {editingId === template.report_id ? (
                <textarea 
                  className="w-full h-64 p-4 bg-slate-900 border-none text-emerald-400 text-[11px] font-mono leading-relaxed outline-none resize-y rounded-b-lg block"
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  spellCheck={false}
                />
              ) : (
                <pre className="p-4 bg-slate-900 text-emerald-400 overflow-x-auto text-[11px] font-mono leading-relaxed rounded-b-lg m-0">
                  {JSON.stringify(template, null, 2)}
                </pre>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
