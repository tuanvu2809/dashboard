import React from 'react';
import { Sidebar } from './components/Sidebar';
import { DataUploader } from './components/DataUploader';
import { Dashboard } from './components/Dashboard';
import { DailyReport } from './components/DailyReport';
import { MTPerformance } from './components/MTPerformance';
import { EcommercePerformance } from './components/EcommercePerformance';
import { CustomerCohort } from './components/CustomerCohort';
import { ReportTemplates } from './components/ReportTemplates';
import { SalesRecord } from './types';

export default function App() {
  const [activeTab, setActiveTab] = React.useState('Overview');
  const [data, setData] = React.useState<SalesRecord[]>([]);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans text-slate-900">
      <Sidebar active={activeTab} setActive={setActiveTab} />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-bold text-slate-800 uppercase tracking-wide">{activeTab}</h1>
            {data.length > 0 && (
              <div className="flex items-center text-[11px] font-medium text-slate-600 gap-2 bg-slate-100 px-3 py-1.5 rounded-md border border-slate-200">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                Data Active: <span className="font-bold text-slate-900">{data.length} rows</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
             {data.length > 0 && (
                <button 
                  onClick={() => setData([])}
                  className="px-3 py-1 text-xs font-semibold bg-white border border-slate-200 text-rose-600 rounded hover:bg-slate-50 transition-colors"
                >
                  Clear Data
                </button>
             )}
          </div>
        </header>

        <main className="flex-1 p-4 overflow-auto flex flex-col gap-4 min-h-0">
          {data.length === 0 ? (
            <DataUploader onDataLoaded={setData} />
          ) : (
            <>
              {activeTab === 'Overview' && <Dashboard data={data} />}
              {activeTab === 'Daily Report' && <DailyReport data={data} />}
              {activeTab === 'MT Performance' && <MTPerformance data={data} />}
              {activeTab === 'EC Performance' && <EcommercePerformance data={data} />}
              {activeTab === 'Customer Cohort' && <CustomerCohort data={data} />}
              {activeTab === 'Report Templates' && <ReportTemplates />}
              {activeTab !== 'Overview' && activeTab !== 'Daily Report' && activeTab !== 'MT Performance' && activeTab !== 'EC Performance' && activeTab !== 'Customer Cohort' && activeTab !== 'Report Templates' && (
                 <div className="flex flex-col items-center justify-center p-12 mt-12 text-center text-slate-500 bg-white border border-dashed border-slate-300 rounded-lg shadow-sm">
                   <h3 className="text-sm font-bold tracking-wide uppercase text-slate-900 mb-2">Tính năng đang phát triển</h3>
                   <p className="max-w-md mx-auto text-xs text-slate-500">Module <b className="text-blue-600">{activeTab}</b> chứa phân tích dữ liệu chuyên sâu sẽ được mở rộng trong lộ trình bản cập nhật kế tiếp của ứng dụng.</p>
                 </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
