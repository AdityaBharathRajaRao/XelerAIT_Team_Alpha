import { useState, useEffect } from "react";
import { Activity, ShieldCheck, Download, Bell, HelpCircle, Sparkles, RefreshCw, FileText } from "lucide-react";
import { HospitalState } from "../types";

interface HeaderProps {
  hospitalState: HospitalState;
  onReset: () => void;
  isLoading: boolean;
  onOpenAssistant: () => void;
  user: any;
  onSignIn: () => void;
  onSignOut: () => void;
  onExportSheets: () => void;
  isExportingSheets: boolean;
  sheetsUrl: string | null;
}

export default function Header({ 
  hospitalState, 
  onReset, 
  isLoading, 
  onOpenAssistant,
  user,
  onSignIn,
  onSignOut,
  onExportSheets,
  isExportingSheets,
  sheetsUrl
}: HeaderProps) {
  const [currentTime, setCurrentTime] = useState<string>("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        month: "short",
        day: "numeric",
        year: "numeric"
      }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleDownloadReport = () => {
    window.open("/api/report/download", "_blank");
  };

  const criticalCount = hospitalState.alerts.filter(a => a.severity === "critical").length;

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur-md">
      {/* Brand & Title */}
      <div className="flex items-center space-x-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 shadow-md shadow-emerald-100">
          <Activity className="h-5 w-5 text-white" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="font-sans text-xl font-bold tracking-tight text-slate-900">
              MEDCOMMAND AI
            </h1>
            <span className="hidden rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-700 uppercase sm:inline-block">
              Host Live Mode
            </span>
          </div>
          <p className="text-[11px] font-medium text-slate-500 uppercase tracking-widest leading-none mt-1">
            Hospital Executive Operating System
          </p>
        </div>
      </div>

      {/* Control Actions & Time telemetry */}
      <div className="flex items-center space-x-4">
        {/* Time telemetry */}
        <div className="hidden flex-col items-end border-r border-slate-200 pr-4 lg:flex">
          <span className="font-mono text-[13px] font-medium text-slate-700">
            {currentTime || "Loading..."}
          </span>
          <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            <ShieldCheck className="h-3 w-3 text-emerald-500" /> AES-256 SECURED
          </span>
        </div>

        {/* Action Triggers */}
        <div className="flex items-center space-x-2">
          {/* Google Sheets Trigger / Link */}
          {user ? (
            <div className="flex items-center space-x-1.5">
              {sheetsUrl ? (
                <a
                  href={sheetsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center space-x-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                  <span>Open Sheets</span>
                </a>
              ) : (
                <button
                  onClick={onExportSheets}
                  disabled={isExportingSheets}
                  className="flex items-center space-x-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span>{isExportingSheets ? "Exporting..." : "Sync Sheets"}</span>
                </button>
              )}
            </div>
          ) : null}

          {/* Quick AI Assistant Trigger */}
          <button
            onClick={onOpenAssistant}
            className="group flex items-center space-x-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-all duration-200 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-600 transition-transform group-hover:rotate-12" />
            <span>AI CEO Companion</span>
          </button>

          {/* Reset System state */}
          <button
            onClick={onReset}
            disabled={isLoading}
            title="Reset Hospital Metrics"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>

          {/* Download Briefing */}
          <button
            onClick={handleDownloadReport}
            className="flex items-center space-x-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Export CEO Brief</span>
          </button>

          {/* User Profile / Login Panel */}
          <div className="border-l border-slate-200 pl-2 ml-2 flex items-center">
            {user ? (
              <div className="flex items-center space-x-2">
                <img
                  src={user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${user.displayName || "CEO"}`}
                  alt="CEO Profile"
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full border border-slate-350 shadow-sm"
                  title={`${user.displayName || "Logged-in CEO"}`}
                />
                <button
                  onClick={onSignOut}
                  className="text-[10px] font-bold text-slate-400 hover:text-slate-600 transition-colors uppercase cursor-pointer"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <button
                onClick={onSignIn}
                className="flex items-center space-x-1.5 rounded-lg bg-teal-55 bg-teal-600 hover:bg-teal-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer shadow-sm"
                title="Connect corporate identity to enable remote sync and Sheets exports."
              >
                <span>Authorize CEO Context</span>
              </button>
            )}
          </div>

          {/* Notification Alert Bell */}
          <div className="relative">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 cursor-pointer">
              <Bell className="h-4 w-4" />
              {hospitalState.alerts.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 font-mono text-[9px] font-bold text-white shadow-sm ring-2 ring-white">
                  {hospitalState.alerts.length}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
