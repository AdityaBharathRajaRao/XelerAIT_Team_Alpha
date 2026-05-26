import { 
  Columns, 
  TrendingUp, 
  Layers, 
  Wrench, 
  Users, 
  Cpu, 
  Heart, 
  ShieldAlert,
  Sparkles,
  ArrowRightLeft
} from "lucide-react";
import { HospitalState } from "../types";

export type SidebarTab = 
  | "executive"
  | "financial"
  | "operations"
  | "equipment"
  | "workforce"
  | "simulation"
  | "sentiment"
  | "compliance";

interface SidebarProps {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  hospitalState: HospitalState;
}

export default function Sidebar({ activeTab, onTabChange, hospitalState }: SidebarProps) {
  // Let's identify indicator counts to highlight inside sidebar tabs
  const criticalCount = hospitalState.alerts.filter(a => a.severity === "critical" || a.severity === "high").length;
  const outstandingDecisions = hospitalState.decisions.filter(d => !d.actionApplied).length;

  const menuItems = [
    {
      id: "executive" as SidebarTab,
      label: "Executive Summary",
      icon: Columns,
      badge: outstandingDecisions > 0 ? `${outstandingDecisions} Tips` : null,
      badgeColor: "bg-emerald-100 text-emerald-800"
    },
    {
      id: "financial" as SidebarTab,
      label: "Financial Analytics",
      icon: TrendingUp,
      badge: `$${(hospitalState.financial.monthlyRevenue / 1000000).toFixed(1)}M`,
      badgeColor: "bg-slate-100 text-slate-700"
    },
    {
      id: "operations" as SidebarTab,
      label: "Operations Command",
      icon: Layers,
      badge: `${Math.round(hospitalState.operations.bedOccupancyPercent)}% Bed`,
      badgeColor: hospitalState.operations.bedOccupancyPercent > 85 ? "bg-amber-100 text-amber-800" : "bg-sky-50 text-sky-800"
    },
    {
      id: "equipment" as SidebarTab,
      label: "Equipment & Utility",
      icon: Wrench,
      badge: hospitalState.equipment.filter(e => e.predictedFailureRisk === "High").length > 0 ? "High Risk" : null,
      badgeColor: "bg-rose-100 text-rose-850 animate-pulse text-xs"
    },
    {
      id: "workforce" as SidebarTab,
      label: "Workforce & Shifts",
      icon: Users,
      badge: `${Math.round(hospitalState.workforce.burnoutRiskPercent)}% Burn`,
      badgeColor: hospitalState.workforce.burnoutRiskPercent > 15 ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-800"
    },
    {
      id: "simulation" as SidebarTab,
      label: "Strategic Simulation",
      icon: Cpu,
      badge: "What-If",
      badgeColor: "bg-purple-100 text-purple-800 font-bold"
    },
    {
      id: "sentiment" as SidebarTab,
      label: "Patient Experience",
      icon: Heart,
      badge: `${hospitalState.sentiment.npsScore} NPS`,
      badgeColor: "bg-pink-50 text-pink-700"
    },
    {
      id: "compliance" as SidebarTab,
      label: "Cyber & HIPAA Security",
      icon: ShieldAlert,
      badge: hospitalState.cybersecurity.hipaaComplianceStatus,
      badgeColor: "bg-teal-50 text-teal-800 text-[9px] font-bold"
    }
  ];

  return (
    <aside className="w-64 border-r border-slate-200 bg-slate-50/50 flex flex-col justify-between shrink-0">
      {/* Navigation list */}
      <div className="flex-1 py-6 px-4 space-y-7 overflow-y-auto">
        <div>
          <span className="px-3 text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
            Systems Management
          </span>
          <nav className="mt-2.5 space-y-1">
            {menuItems.slice(0, 5).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold tracking-tight transition-all cursor-pointer ${
                    isActive 
                      ? "bg-slate-900 text-white shadow-sm shadow-slate-900/10" 
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-emerald-400" : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`px-2 py-0.5 rounded text-[9px] font-semibold ${isActive ? "bg-white/20 text-white" : item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <span className="px-3 text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
            Executive Lab & Insight
          </span>
          <nav className="mt-2.5 space-y-1">
            {menuItems.slice(5).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold tracking-tight transition-all cursor-pointer ${
                    isActive 
                      ? "bg-slate-900 text-white shadow-sm shadow-slate-900/10" 
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-emerald-400" : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isActive ? "bg-white/20 text-white" : item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Live system state diagnostic footprint */}
        <div className="bg-slate-900 rounded-xl p-3 text-slate-400 border border-slate-800 font-mono text-[10px] space-y-2">
          <div className="flex items-center justify-between text-[9px] font-semibold tracking-wider text-slate-500 uppercase border-b border-slate-800 pb-1.5">
            <span>Server Payload</span>
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <div className="flex justify-between">
            <span>Buffer Ingress:</span>
            <span className="text-emerald-400">ACTIVE</span>
          </div>
          <div className="flex justify-between">
            <span>Critical Alerts:</span>
            <span className={criticalCount > 0 ? "text-rose-400 font-bold" : "text-slate-400"}>
              {criticalCount}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Net Profit Margin:</span>
            <span className="text-white font-bold">{hospitalState.financial.netProfitMargin}%</span>
          </div>
        </div>
      </div>

      {/* Product Footer footer */}
      <div className="p-4 border-t border-slate-200 bg-white">
        <div className="rounded-lg bg-emerald-50 p-2.5 flex items-start gap-2">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="block text-[10px] font-bold text-emerald-900">MEDCOMMAND ADVISORY ON</span>
            <span className="block text-[9px] text-emerald-700 leading-tight">ICU bottleneck peak risk tomorrow. Autorun recommendations.</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
