import { useState, useEffect, useRef } from "react";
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
  ArrowUpRight, 
  ArrowDownRight, 
  Activity, 
  AlertTriangle, 
  CheckCircle, 
  Play, 
  Clock, 
  FileText, 
  MessageSquare, 
  Send, 
  RotateCcw, 
  Info,
  DollarSign,
  TrendingDown,
  Percent,
  AlertCircle
} from "lucide-react";
import Header from "./components/Header";
import Sidebar, { SidebarTab } from "./components/Sidebar";
import { HospitalState, SimulationInput, SimulationResult, ChatMessage } from "./types";
import { initAuth, googleSignIn, logout, db } from "./lib/firebase";
import { doc, setDoc, deleteDoc, collection, query, getDocs } from "firebase/firestore";

export default function App() {
  const [activeTab, setActiveTab] = useState<SidebarTab>("executive");
  const [hospitalState, setHospitalState] = useState<HospitalState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Browser desktop notification states
  const [notificationPermission, setNotificationPermission] = useState<string>(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const notifiedAlertIds = useRef<Set<string>>(new Set());

  // Request browser notification permission
  const handleRequestNotificationPermission = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        const result = await Notification.requestPermission();
        setNotificationPermission(result);
        if (result === "granted") {
          new Notification("MedCommand Console Active", {
            body: "CEO Boardroom notifications and urgent telemetry alarms are now live on your desktop.",
            icon: "https://api.dicebear.com/7.x/identicon/svg?seed=medcommand"
          });
        }
      } catch (err) {
        console.error("Failed to request native notification permissions:", err);
      }
    } else {
      alert("Browser notifications are not supported by your current browser environment.");
    }
  };

  // Dispatch a test alert notification to verify standard permissions
  const handleDispatchTestNotification = () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification("MedCommand Simulation Test Ping", {
          body: "Urgent Warning: Outpatient (OPD) clinic overload at 182% threshold. Automatic scheduling requested.",
          icon: "https://api.dicebear.com/7.x/identicon/svg?seed=medcommand_test"
        });
      } else {
        handleRequestNotificationPermission();
      }
    } else {
      alert("Browser notifications are not supported by your current browser environment.");
    }
  };

  // Watch for any new alerts in hospitalState to dispatch native browser notifications
  useEffect(() => {
    if (!hospitalState || !hospitalState.alerts) return;

    // Seed on first load to prevent notification spam on initial mounting
    if (notifiedAlertIds.current.size === 0) {
      hospitalState.alerts.forEach((alert) => notifiedAlertIds.current.add(alert.id));
      return;
    }

    // Process new alerts
    hospitalState.alerts.forEach((alert) => {
      if (!notifiedAlertIds.current.has(alert.id)) {
        notifiedAlertIds.current.add(alert.id);

        if (notificationPermission === "granted") {
          new Notification(`MedCommand SYSTEM WARNING: ${alert.department}`, {
            body: alert.description,
            icon: "https://api.dicebear.com/7.x/identicon/svg?seed=medcommand",
            tag: alert.id
          });
        }
      }
    });
  }, [hospitalState?.alerts, notificationPermission]);

  // Firebase auth & Sheets states
  const [user, setUser] = useState<any>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [savedSimulationsList, setSavedSimulationsList] = useState<any[]>([]);
  const [newSimName, setNewSimName] = useState<string>("");
  const [isSavingSim, setIsSavingSim] = useState<boolean>(false);
  const [isFetchingSims, setIsFetchingSims] = useState<boolean>(false);
  const [sheetsUrl, setSheetsUrl] = useState<string | null>(null);
  const [isExportingSheets, setIsExportingSheets] = useState<boolean>(false);

  // Hook up auth on mount
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setAccessToken(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch saved simulations from Firestore when user shifts
  useEffect(() => {
    if (user) {
      fetchSavedSimulations();
    } else {
      setSavedSimulationsList([]);
      setSheetsUrl(null);
    }
  }, [user]);

  const fetchSavedSimulations = async () => {
    if (!user) return;
    try {
      setIsFetchingSims(true);
      const q = query(collection(db, "users", user.uid, "simulations"));
      const querySnapshot = await getDocs(q);
      const sims: any[] = [];
      querySnapshot.forEach((doc) => {
        sims.push({ id: doc.id, ...doc.data() });
      });
      setSavedSimulationsList(sims.sort((a, b: any) => b.createdAt.localeCompare(a.createdAt)));
    } catch (err) {
      console.error("Failed to load simulations from Firestore:", err);
    } finally {
      setIsFetchingSims(false);
    }
  };

  const handleSignIn = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        
        // Ensure user settings profile is saved under /users/{userId} to satisfy security rules blueprint schema
        await setDoc(doc(db, "users", result.user.uid), {
          uid: result.user.uid,
          email: result.user.email || "",
          name: result.user.displayName || "CEO",
          createdAt: new Date().toISOString()
        });
      }
    } catch (err) {
      console.error("Sign-in / User creation record failed:", err);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
      setUser(null);
      setAccessToken(null);
    } catch (err) {
      console.error("Sign-out failed:", err);
    }
  };

  const handleSaveSimulation = async () => {
    if (!user || !newSimName.trim() || !simResult) return;
    try {
      setIsSavingSim(true);
      const simId = "sim_" + Date.now();
      const simData = {
        id: simId,
        userId: user.uid,
        name: newSimName,
        opdLoadIncreasePercent: simInput.opdLoadIncreasePercent,
        bedsAddedCount: simInput.bedsAddedCount,
        newIcuWingAdded: simInput.newIcuWingAdded,
        nurseOvertimeReducedPercent: simInput.nurseOvertimeReducedPercent,
        surgeryCapacityIncreasePercent: simInput.surgeryCapacityIncreasePercent,
        result: simResult,
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(db, "users", user.uid, "simulations", simId), simData);
      setNewSimName("");
      await fetchSavedSimulations();
    } catch (err) {
      console.error("Failed to save simulation to Firestore:", err);
    } finally {
      setIsSavingSim(false);
    }
  };

  const handleDeleteSimulation = async (simId: string) => {
    if (!user) return;
    if (!confirm("Are you sure you want to delete this saved simulation run?")) return;
    try {
      await deleteDoc(doc(db, "users", user.uid, "simulations", simId));
      await fetchSavedSimulations();
    } catch (err) {
      console.error("Failed to delete simulation:", err);
    }
  };

  const handleRestoreSimulation = (sim: any) => {
    setSimInput({
      opdLoadIncreasePercent: sim.opdLoadIncreasePercent,
      bedsAddedCount: sim.bedsAddedCount,
      newIcuWingAdded: sim.newIcuWingAdded,
      nurseOvertimeReducedPercent: sim.nurseOvertimeReducedPercent,
      surgeryCapacityIncreasePercent: sim.surgeryCapacityIncreasePercent
    });
    setSimResult(sim.result);
  };

  const handleExportSheets = async () => {
    if (!accessToken) return;
    try {
      setIsExportingSheets(true);
      const res = await fetch("/api/export-sheets", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        }
      });
      if (res.ok) {
        const result = await res.json();
        if (result.success) {
          setSheetsUrl(result.url);
        }
      } else {
        const errData = await res.json();
        console.error("Export Sheets error details:", errData);
      }
    } catch (err) {
      console.error("Google Sheets export request failed:", err);
    } finally {
      setIsExportingSheets(false);
    }
  };
  
  // Simulation Panel state
  const [simInput, setSimInput] = useState<SimulationInput>({
    opdLoadIncreasePercent: 10,
    bedsAddedCount: 15,
    newIcuWingAdded: false,
    nurseOvertimeReducedPercent: 20,
    surgeryCapacityIncreasePercent: 15
  });
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // AI Assistant Chat state
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "msg-initial",
      role: "model",
      text: "Welcome, Commander. I am your MedCommand Executive Advisor. Reviewing today's hospital telemetry, I detected high ICU capacity risk and an alarming hardware degradation on the primary X-Ray. What operational query might I analyze for you today?",
      timestamp: "Just now"
    }
  ]);
  const [userInput, setUserInput] = useState<string>("");
  const [isAiResponding, setIsAiResponding] = useState<boolean>(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Fetch hospital metrics from server
  const fetchMetrics = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/metrics");
      if (res.ok) {
        const data = await res.json();
        setHospitalState(data);
      }
    } catch (err) {
      console.error("Failed to load hospital state data", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Run initial fetch
  useEffect(() => {
    fetchMetrics();
  }, []);

  // Run simulation whenever simulation inputs or active tab changes
  useEffect(() => {
    if (activeTab === "simulation" || !simResult) {
      triggerSimulation();
    }
  }, [simInput]);

  // Handle active command decision toggles
  const handleToggleDecisionAction = async (decisionId: string, currentlyApplied: boolean) => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/metrics/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decisionId, applied: !currentlyApplied })
      });
      if (res.ok) {
        const result = await res.json();
        if (result.success) {
          setHospitalState(result.activeState);
        }
      }
    } catch (err) {
      console.error("Action toggle execution failed", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Reset metrics
  const handleResetMetrics = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/metrics/reset", { method: "POST" });
      if (res.ok) {
        const result = await res.json();
        if (result.success) {
          setHospitalState(result.activeState);
        }
      }
    } catch (err) {
      console.error("Reset metrics failed", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Trigger strategic simulation
  const triggerSimulation = async () => {
    try {
      setIsSimulating(true);
      const res = await fetch("/api/simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(simInput)
      });
      if (res.ok) {
        const result = await res.json();
        setSimResult(result);
      }
    } catch (err) {
      console.error("Simulation model failed", err);
    } finally {
      setIsSimulating(false);
    }
  };

  // Trigger AI assistant question
  const handleSendChatMessage = async (presetText?: string) => {
    const textToSend = presetText || userInput;
    if (!textToSend.trim()) return;

    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMsg]);
    if (!presetText) setUserInput("");
    setIsAiResponding(true);

    try {
      // Auto fold open the chat if it is not open
      setIsChatOpen(true);
      
      const res = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...chatMessages, userMsg],
          userContextInput: textToSend
        })
      });

      if (res.ok) {
        const data = await res.json();
        const aiMsg: ChatMessage = {
          id: `msg-ai-${Date.now()}`,
          role: "model",
          text: data.message,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setChatMessages(prev => [...prev, aiMsg]);
      }
    } catch (err) {
      console.error("AI companion chat error", err);
    } finally {
      setIsAiResponding(false);
      // Auto-scroll logic
      setTimeout(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    }
  };

  if (!hospitalState) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-50 font-sans">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
          <h2 className="text-sm font-semibold tracking-wide text-slate-700">Configuring MedCommand Intelligence...</h2>
          <p className="text-xs text-slate-400 font-mono">Telemetry sync in progress</p>
        </div>
      </div>
    );
  }

  const { financial, operations, quality, predictions, infrastructureCosts, equipment, departments, workforce, sentiment, cybersecurity, decisions, alerts, monthlyTrend } = hospitalState;

  return (
    <div className="flex h-screen w-screen flex-col bg-slate-100 overflow-hidden font-sans antialiased text-slate-800">
      
      {/* 1. Header Navigation strip */}
      <Header 
        hospitalState={hospitalState} 
        onReset={handleResetMetrics} 
        isLoading={isLoading} 
        onOpenAssistant={() => setIsChatOpen(prev => !prev)}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onExportSheets={handleExportSheets}
        isExportingSheets={isExportingSheets}
        sheetsUrl={sheetsUrl}
      />

      {/* Main core splits */}
      <div className="flex flex-1 overflow-hidden relative">
        
        {/* 2. Left side CEO specialized navigation */}
        <Sidebar activeTab={activeTab} onTabChange={setActiveTab} hospitalState={hospitalState} />

        {/* 3. Main Dashboard Display Canvas */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Active alerts notification banner if extreme issues persist */}
          {alerts.length > 0 && activeTab === "executive" && (
            <div id="executive-alerts-banner" className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-r-xl shadow-sm flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="flex justify-between items-center sm:flex-row flex-col gap-2">
                  <h3 className="text-xs font-bold text-rose-900 uppercase tracking-wider">Active System Alerts</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Native alert integration buttons */}
                    {notificationPermission !== "granted" ? (
                      <button
                        onClick={handleRequestNotificationPermission}
                        className="text-[10px] bg-indigo-600 text-white font-bold px-2 py-0.5 rounded shadow-sm hover:bg-indigo-505 hover:bg-indigo-500 transition-colors cursor-pointer"
                        title="Authorize system pop-ups for critical hospital alerts"
                      >
                        🔔 Enable Desktop Notifications
                      </button>
                    ) : (
                      <button
                        onClick={handleDispatchTestNotification}
                        className="text-[10px] bg-rose-200 text-rose-800 font-bold px-2 py-0.5 rounded hover:bg-rose-350 hover:bg-rose-300 transition-colors cursor-pointer animate-pulse"
                        title="Trigger reference browser alert simulation"
                      >
                        ⚡ Simulate Notification Ping
                      </button>
                    )}
                    <span className="text-[10px] font-mono text-rose-500 bg-rose-100 px-2 py-0.5 rounded-full font-bold uppercase">{alerts.length} Warnings Active</span>
                  </div>
                </div>
                <div className="mt-2 text-xs text-rose-800 space-y-1 font-medium">
                  {alerts.map((alert) => (
                    <div key={alert.id} className="flex gap-1.5 items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0 animate-ping" />
                      <span><strong>{alert.department}:</strong> {alert.description} <span className="text-rose-500/70">({alert.timestamp})</span></span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Render individual dashboard modules */}
          
          {/********************************************
           * TAB 1: EXECUTIVE CEO HOME DASHBOARD
           ********************************************/}
          {activeTab === "executive" && (
            <div id="tab-executive-summary" className="space-y-6">
              
              {/* Context brief overview */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-white/60 p-4 border border-slate-200 rounded-xl">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">Hospital Command Room</h2>
                  <p className="text-xs text-slate-500 font-medium">Underlying data models represent enterprise-level clinical and capital telemetry in real-time.</p>
                </div>
                <div className="flex items-center gap-3">
                  {/* Push Notifications Configuration */}
                  <button
                    onClick={notificationPermission === "granted" ? handleDispatchTestNotification : handleRequestNotificationPermission}
                    className={`flex items-center space-x-1 border rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors ${
                      notificationPermission === "granted"
                        ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700"
                        : "bg-indigo-600 hover:bg-indigo-500 text-white border-transparent"
                    }`}
                    title={notificationPermission === "granted" ? "Verify notifications on your computer" : "Enable desktop browser popups for notifications"}
                  >
                    <span>{notificationPermission === "granted" ? "🔔 Notifications Active" : "🔔 Setup Desktop Alerts"}</span>
                  </button>
                  <div className="rounded-lg bg-emerald-100/80 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                    Expected EBITDA margin this month: <strong className="font-mono text-emerald-900">{financial.netProfitMargin}%</strong>
                  </div>
                  <div className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800">
                    Predicted Bed Shortage: <strong className="font-mono text-rose-900">{predictions.predictedBedShortageCount} units</strong>
                  </div>
                </div>
              </div>

              {/* CEO Boardroom Key Metrics strip */}
              <section className="space-y-3">
                <h3 className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Boardroom KPIs</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  
                  {/* Revenue metrics (Finance Card) */}
                  <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div className="absolute top-0 right-0 h-24 w-24 bg-teal-50 rounded-full -mr-6 -mt-6 group-hover:bg-teal-100/60 transition-colors" />
                    <div className="relative">
                      <span className="inline-block p-2 rounded-lg bg-teal-50 text-teal-700">
                        <DollarSign className="h-4 w-4" />
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 block tracking-widest uppercase mt-3">Monthly EBITDA Revenue</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-mono text-2xl font-bold text-slate-900">${(financial.monthlyRevenue / 1000).toLocaleString()}K</span>
                        <span className="text-xs text-emerald-600 font-bold flex items-center gap-0.5">
                          <ArrowUpRight className="h-3 w-3" /> +6.4%
                        </span>
                      </div>
                      <div className="mt-3 flex justify-between text-[11px] font-medium text-slate-500 border-t border-slate-100 pt-2.5">
                        <span>Today Ingress:</span>
                        <span className="font-mono text-slate-800 font-bold">${financial.revenueToday.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Bed Occupancy Card */}
                  <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div className="absolute top-0 right-0 h-24 w-24 bg-sky-50 rounded-full -mr-6 -mt-6 group-hover:bg-sky-100/60 transition-colors" />
                    <div className="relative">
                      <span className="inline-block p-2 rounded-lg bg-sky-50 text-sky-700">
                        <Layers className="h-4 w-4" />
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 block tracking-widest uppercase mt-3">Bed Occupancy Intensity</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-mono text-2xl font-bold text-slate-900">{operations.bedOccupancyPercent}%</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${operations.bedOccupancyPercent > 80 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                          {operations.bedOccupancyPercent > 80 ? "High Load" : "Optimal"}
                        </span>
                      </div>
                      <div className="mt-3 flex justify-between text-[11px] font-medium text-slate-500 border-t border-slate-100 pt-2.5">
                        <span>ICU Capacity utilization:</span>
                        <span className="font-mono text-red-600 font-bold">{operations.icuCapacityPercent}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Operational Quality Score card */}
                  <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div className="absolute top-0 right-0 h-24 w-24 bg-pink-50 rounded-full -mr-6 -mt-6 group-hover:bg-pink-100/60 transition-colors" />
                    <div className="relative">
                      <span className="inline-block p-2 rounded-lg bg-pink-50 text-pink-700">
                        <Heart className="h-4 w-4" />
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 block tracking-widest uppercase mt-3">Patient Satisfaction Score</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-mono text-2xl font-bold text-slate-900">{quality.patientSatisfactionScore}</span>
                        <span className="text-[11px] font-semibold text-pink-700">NPS: {sentiment.npsScore}</span>
                      </div>
                      <div className="mt-3 flex justify-between text-[11px] font-medium text-slate-500 border-t border-slate-100 pt-2.5">
                        <span>Readmission Frequency:</span>
                        <span className="font-mono text-slate-800 font-bold">{quality.readmissionRatePercent}%</span>
                      </div>
                    </div>
                  </div>

                  {/* AI Prediction Overload warning card */}
                  <div className="bg-white rounded-xl p-5 border-2 border-emerald-500/30 bg-gradient-to-br from-white to-emerald-50/10 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 h-20 w-20 bg-emerald-50 rounded-full -mr-5 -mt-5" />
                    <div className="relative">
                      <span className="inline-block p-2 rounded-lg bg-emerald-100 text-emerald-800">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <span className="text-[10px] font-bold text-emerald-400 block tracking-widest uppercase mt-3">AI Estimated ICU Stress</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-mono text-2xl font-bold text-rose-600">Tomorrow peak</span>
                        <span className="text-xs text-slate-500 font-bold font-mono">~95%</span>
                      </div>
                      <div className="mt-3 text-[10px] leading-tight font-semibold text-orange-700">
                        * Recommendation active: autorun high impact decisions below.
                      </div>
                    </div>
                  </div>

                </div>
              </section>

              {/* CEO Active Decision Command Center */}
              <section className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800 relative overflow-hidden">
                <div className="absolute top-0 right-0 h-40 w-40 bg-emerald-950/20 rounded-full -mr-16 -mt-16 border border-emerald-900/30" />
                
                <div className="relative">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        <h3 className="font-sans text-md font-bold tracking-tight text-white">
                          CEO DECISION CENTER & RECOMMENDER
                        </h3>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Rather than displaying raw charts, our AI recommends high value operational actions with estimated EBITDA contribution. Apply recommendations instantly.
                      </p>
                    </div>

                    <div className="bg-slate-800/80 rounded-lg px-3 py-1.5 border border-slate-700 text-xs font-mono font-medium flex gap-4">
                      <div>
                        <span className="text-slate-500 block text-[9px] uppercase tracking-wider leading-none">Claims Leakage</span>
                        <span className="text-white font-bold">${financial.outstandingClaims.toLocaleString()}</span>
                      </div>
                      <div className="border-l border-slate-700 pl-3">
                        <span className="text-slate-500 block text-[9px] uppercase tracking-wider leading-none">Leakage Margin</span>
                        <span className="text-rose-400 font-bold">{financial.revenueLeakagePercent}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Decision Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-slate-950 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-800">
                        <tr>
                          <th className="p-3">Insight / Recommendation</th>
                          <th className="p-3">Business / Clinical Impact</th>
                          <th className="p-2">Suggest Action</th>
                          <th className="p-3 text-right">EBITDA Impact</th>
                          <th className="p-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {decisions.map((dec) => (
                          <tr key={dec.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="p-3 font-medium">
                              <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
                                dec.severity === "Red" ? "bg-rose-500" :
                                dec.severity === "Orange" ? "bg-amber-500" : "bg-yellow-500"
                              }`} />
                              {dec.insight}
                            </td>
                            <td className="p-3 text-slate-400 font-medium">{dec.businessImpact}</td>
                            <td className="p-2">
                              <span className="bg-slate-950 text-slate-100 border border-slate-700 px-2 py-1 rounded text-[11px] font-semibold tracking-tight">
                                {dec.suggestedAction}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-emerald-400 font-bold text-right text-sm">
                              +${dec.financialImpactValue.toLocaleString()}
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => handleToggleDecisionAction(dec.id, !!dec.actionApplied)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer ${
                                  dec.actionApplied 
                                    ? "bg-emerald-600 text-white hover:bg-emerald-500" 
                                    : "bg-slate-850 hover:bg-slate-800 text-teal-400 border border-teal-500/30"
                                }`}
                              >
                                {dec.actionApplied ? "Active ✓" : "Authorize"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 p-3 bg-emerald-950/20 border border-emerald-800/50 rounded-xl flex items-center justify-between text-xs text-emerald-200">
                    <span className="flex items-center gap-2">
                      <Info className="h-4 w-4 shrink-0 text-emerald-400" />
                      <strong>Active Decision ROI:</strong> Applying all recommendations increases net operating margin, reduces ICU bottlenecks, and recaptures insurance claim leaks.
                    </span>
                    <button 
                      onClick={() => handleSendChatMessage("How can we further optimize EBITDA and bed shortages?")}
                      className="text-emerald-300 hover:text-white font-bold underline flex items-center gap-1 cursor-pointer"
                    >
                      Analyze with AI Companion <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </section>

              {/* Subordinate Split rows: Live Telemetry Heatmap & Quick AI advice */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Departmental EBITDA & margins breakdown */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm col-span-2">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">Profitability by Department</h3>
                    <span className="text-xs font-bold text-slate-500 uppercase">Telemetry list</span>
                  </div>

                  <div className="space-y-3.5">
                    {departments.map((dept) => (
                      <div key={dept.department} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-slate-800">{dept.department}</span>
                          <span className="font-mono text-slate-500 font-medium">
                            ${(dept.revenue / 1000).toFixed(0)}K Rev / <span className="text-emerald-600 font-bold">{dept.profitMargin}% Margin</span>
                          </span>
                        </div>
                        {/* Custom visual horizontal meter proportional bar styling */}
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
                          <div 
                            className="bg-teal-500 rounded-l-full" 
                            style={{ width: `${(dept.revenue / 1500000) * 100}%` }} 
                            title={`Revenue contribution proportion`}
                          />
                          <div 
                            className="bg-emerald-400" 
                            style={{ width: `${dept.profitMargin}%` }} 
                            title={`EBITDA profitability margin indicator`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tactical digital twin advice block */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                      <h4 className="text-xs font-bold tracking-widest text-slate-400 uppercase">AI Predictive Analytics</h4>
                      <span className="bg-emerald-50 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase">Realtime</span>
                    </div>

                    <div className="space-y-4">
                      <div className="bg-slate-50 p-3 rounded-xl space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Expected Bed Shortages</span>
                        <p className="text-sm font-bold text-slate-900 leading-tight">
                          {predictions.predictedBedShortageCount} acute triage patient beds
                        </p>
                        <span className="text-[10px] font-medium text-slate-500 block">
                          Forecast model projects shortages within the next 48 hours.
                        </span>
                      </div>

                      <div className="bg-slate-50 p-3 rounded-xl space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase font-mono">Pharmacy Out-of-Stock Risk</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-lg font-bold text-amber-600">{predictions.pharmacyStockoutRiskPercent}%</span>
                          <span className="text-xs font-semibold text-slate-600">for specific cardiac drugs</span>
                        </div>
                        <p className="text-[10px] font-medium text-slate-500">
                          Automated ordering triggers active on MedCommand API.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <button 
                      onClick={() => handleSendChatMessage("What is causing the predicted bed shortage?")}
                      className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 px-3 py-2 text-xs font-bold text-teal-800 transition-colors uppercase tracking-tight cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                      Resolve Bed Shortage
                    </button>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/********************************************
           * TAB 2: DETAILED EXECUTIVE FINANCIALS
           ********************************************/}
          {activeTab === "financial" && (
            <div id="tab-financial-analytics" className="space-y-6">
              <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Financial Intelligence Room</h2>
                  <p className="text-xs text-slate-500">Executive metrics matching average health indices, claims leakage and monthly margins.</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Estimated EBITDA</span>
                  <span className="font-mono text-xl font-bold text-emerald-600">32.6% Margin</span>
                </div>
              </div>

              {/* Grid detail */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Visual Chart - Revenue Trends - Dynamic SVG */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm lg:col-span-2">
                  <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-2">
                    <h3 className="text-xs font-bold text-slate-400 tracking-widest uppercase">EBITDA & Operating Cost Trend</h3>
                    <div className="flex gap-3 text-xs">
                      <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Revenue</span>
                      <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Operating Cost</span>
                    </div>
                  </div>

                  {/* Pure SVG Line Chart */}
                  <div className="h-64 w-full relative">
                    <svg viewBox="0 0 500 200" className="w-full h-full overflow-visible">
                      {/* Grid background lines */}
                      <line x1="40" y1="20" x2="480" y2="20" stroke="#e2e8f0" strokeDasharray="3 3" />
                      <line x1="40" y1="80" x2="480" y2="80" stroke="#e2e8f0" strokeDasharray="3 3" />
                      <line x1="40" y1="140" x2="480" y2="140" stroke="#e2e8f0" strokeDasharray="3 3" />
                      <line x1="40" y1="180" x2="480" y2="180" stroke="#94a3b8" />

                      {/* Revenue Paths -- Points: Jan: 5.12M, Feb: 5.2M, Mar: 5.38M, Apr: 5.31M, May: 5.46M */}
                      {/* Map revenue to heights (e.g. 5.12M -> 180 - (5.12M / 6M) * 160) */}
                      <path 
                        d="M 40 45 L 140 42 L 240 37 L 340 40 L 440 34" 
                        fill="none" 
                        stroke="#10b981" 
                        strokeWidth="3.5" 
                        strokeLinecap="round" 
                      />
                      {/* Cost paths -- Points: 3.51M, 3.55M, 3.61M, 3.64M, 3.68M */}
                      <path 
                        d="M 40 86 L 140 85 L 240 83 L 340 82 L 440 81" 
                        fill="none" 
                        stroke="#94a3b8" 
                        strokeWidth="2.5" 
                        strokeDasharray="4 4" 
                        strokeLinecap="round" 
                      />

                      {/* Line Points */}
                      <circle cx="40" cy="45" r="5.5" fill="#10b981" />
                      <circle cx="140" cy="42" r="5.5" fill="#10b981" />
                      <circle cx="240" cy="37" r="5.5" fill="#10b981" />
                      <circle cx="340" cy="40" r="5.5" fill="#10b981" />
                      <circle cx="440" cy="34" r="5.5" fill="#10b981" />

                      {/* Text levels */}
                      <text x="40" y="195" textAnchor="middle" className="text-[10px] fill-slate-500 font-bold font-mono">Jan</text>
                      <text x="140" y="195" textAnchor="middle" className="text-[10px] fill-slate-500 font-bold font-mono">Feb</text>
                      <text x="240" y="195" textAnchor="middle" className="text-[10px] fill-slate-500 font-bold font-mono">Mar</text>
                      <text x="340" y="195" textAnchor="middle" className="text-[10px] fill-slate-500 font-bold font-mono">Apr</text>
                      <text x="440" y="195" textAnchor="middle" className="text-[10px] fill-slate-500 font-bold font-mono">May (Est)</text>

                      {/* Y-axis values */}
                      <text x="35" y="24" textAnchor="end" className="text-[9px] fill-slate-400 font-mono font-bold">$6.0M</text>
                      <text x="35" y="84" textAnchor="end" className="text-[9px] fill-slate-400 font-mono font-bold">$4.0M</text>
                      <text x="35" y="144" textAnchor="end" className="text-[9px] fill-slate-400 font-mono font-bold">$2.0M</text>
                    </svg>
                  </div>
                </div>

                {/* KPI metrics - financial health card */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-400 tracking-widest uppercase mb-3">Enterprise Financial KPIs</h3>
                    
                    <div className="space-y-4">
                      <div className="border-b border-slate-100 pb-3">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">ARPOB (Avg Rev Per Occupied Bed)</span>
                        <span className="font-mono text-lg font-bold text-slate-900">${financial.arpoB.toLocaleString()}</span>
                        <p className="text-[10px] text-slate-500">Benchmark ARPOB standard is highly stable.</p>
                      </div>

                      <div className="border-b border-slate-100 pb-3">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Cost per Retained Patient Intake</span>
                        <span className="font-mono text-lg font-bold text-slate-900">${financial.costPerPatient}</span>
                        <p className="text-[10px] text-slate-500">Includes direct clinical and HVAC overhead allocations.</p>
                      </div>

                      <div className="">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Cash Flow Status</span>
                        <span className="font-mono text-sm font-semibold text-emerald-600 block mt-1">{financial.cashFlowStatus}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl text-[11px] leading-tight font-medium text-slate-500 border border-slate-200 mt-4">
                    <strong>CFO Insight:</strong> Outstanding insurance claims level of <strong>${(financial.outstandingClaims/1000000).toFixed(2)}M</strong> is dragging direct margins. Apply the payer API pre-check recommendations to accelerate recovery.
                  </div>
                </div>

              </div>
            </div>
          )}

          {/********************************************
           * TAB 3: REAL-TIME OPERATIONS COMMAND
           ********************************************/}
          {activeTab === "operations" && (
            <div id="tab-operations-command" className="space-y-6">
              
              <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-slate-200">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Real-Time Monitoring Deck</h2>
                  <p className="text-xs text-slate-500">Bed map indices, surgical schedules, and active delays tracking.</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">OPD Load</span>
                  <span className="font-mono text-xl font-bold text-teal-600">{operations.opdLoad} Patients Today</span>
                </div>
              </div>

              {/* Operations Matrix grids */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">ICU utilization</span>
                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="font-mono text-2xl font-bold text-red-600">{operations.icuCapacityPercent}%</span>
                    <span className="text-xs text-rose-500 font-bold animate-pulse">Critical High</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded mt-3">
                    <div className="bg-rose-500 h-2 rounded" style={{ width: `${operations.icuCapacityPercent}%` }} />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider font-mono">OPD Clinic Patients</span>
                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="font-mono text-2xl font-bold text-slate-900">{operations.opdLoad}</span>
                    <span className="text-xs text-slate-500">Incoming load</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded mt-3">
                    <div className="bg-teal-500 h-2 rounded" style={{ width: `72%` }} />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">OT/Surgical Efficiency</span>
                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="font-mono text-2xl font-bold text-slate-900">{operations.surgeryUtilizationPercent}%</span>
                    <span className="text-xs text-emerald-600 font-bold">Optimal scheduler</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded mt-3">
                    <div className="bg-emerald-500 h-2 rounded" style={{ width: `${operations.surgeryUtilizationPercent}%` }} />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Average waiting delay</span>
                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="font-mono text-2xl font-bold text-slate-900">{operations.averageWaitingTimeMinutes} mins</span>
                    <span className="text-xs text-amber-500 font-bold">Spiked index</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded mt-3">
                    <div className="bg-amber-500 h-2 rounded" style={{ width: `65%` }} />
                  </div>
                </div>

              </div>

              {/* Digital Twin simulated Heatmap */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <h3 className="text-xs font-bold text-slate-400 tracking-widest uppercase mb-3">Live Department Heatmap & Wait Indexes</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-medium">
                  <div className="p-4 rounded-xl bg-orange-50 border border-orange-200">
                    <div className="flex justify-between items-center mb-1">
                      <strong className="text-orange-950 font-bold">Emergency Triage</strong>
                      <span className="h-2 w-2 rounded-full bg-orange-500" />
                    </div>
                    <p className="text-[11px] text-orange-850">Wait queues: <strong>45 mins</strong></p>
                    <p className="text-[10px] text-orange-600 mt-1 uppercase tracking-wider">Surge detected</p>
                  </div>

                  <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                    <div className="flex justify-between items-center mb-1">
                      <strong className="text-red-950 font-bold">ICU Ward A</strong>
                      <span className="h-2 w-2 rounded-full bg-red-600 animate-ping" />
                    </div>
                    <p className="text-[11px] text-red-850">Saturation: <strong>92% Bed Occupancy</strong></p>
                    <p className="text-[10px] text-red-600 mt-1 uppercase tracking-wider">Immediate shift balance advised</p>
                  </div>

                  <div className="p-4 rounded-xl bg-emerald-55/70 bg-emerald-50/50 border border-emerald-250 border-emerald-250/20">
                    <div className="flex justify-between items-center mb-1">
                      <strong className="text-emerald-950">Radiology Suite</strong>
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    </div>
                    <p className="text-[11px] text-emerald-850">Downtime risk is lower post calibration</p>
                    <p className="text-[10px] text-emerald-600 mt-1 uppercase tracking-wider">Active telemetry ok</p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex justify-between items-center mb-1">
                      <strong className="text-slate-900">Pharmacy Center</strong>
                      <span className="h-2 w-2 rounded-full bg-slate-400" />
                    </div>
                    <p className="text-[11px] text-slate-600">Dispense times: <strong>11 mins</strong></p>
                    <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-wider">Stable pipeline</p>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/********************************************
           * TAB 4: UTILITY & EQUIPMENT CENTER
           ********************************************/}
          {activeTab === "equipment" && (
            <div id="tab-equipment-utilities" className="space-y-6">
              
              {/* Split utilities cost and equipment risk */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* A. Utilities operational list */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-3">Enterprise Infrastructure Operating Costs</h3>
                  
                  <div className="overflow-x-auto text-xs font-semibold">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px]">
                        <tr>
                          <th className="p-2.5">Category Cost Ledger</th>
                          <th className="p-2.5 text-right">Daily Allocation</th>
                          <th className="p-2.5 text-right">Monthly Costs</th>
                          <th className="p-2.5">Telemetry Info</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {infrastructureCosts.map((infra) => (
                          <tr key={infra.category} className="hover:bg-slate-50">
                            <td className="p-2.5 font-bold text-slate-800">{infra.category}</td>
                            <td className="p-2.5 text-right font-mono text-slate-600">${infra.dailyCost.toLocaleString()}</td>
                            <td className="p-2.5 text-right font-mono text-slate-900 font-bold">${infra.monthlyCost.toLocaleString()}</td>
                            <td className="p-2.5 text-[10px] text-slate-500">{infra.utilization}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* B. Heavy machinery health tracker list */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">Diagnostic Machinery Health Monitor</h3>
                  
                  <div className="space-y-3.5">
                    {equipment.map((machine) => (
                      <div key={machine.id} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex justify-between items-center gap-4 text-xs">
                        <div className="space-y-1">
                          <strong className="text-slate-900 font-bold block">{machine.name}</strong>
                          <span className="text-[10px] text-slate-500 uppercase font-medium">{machine.department} · MTBF: {machine.mtbfHours} Hrs</span>
                          <span className="block text-[10px] text-slate-400">AMC Renewal: {machine.amcRenewalDate}</span>
                        </div>
                        
                        <div className="text-right whitespace-nowrap">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold uppercase mb-1.5 ${
                            machine.predictedFailureRisk === "High" ? "bg-rose-100 text-rose-800 animate-pulse" :
                            machine.predictedFailureRisk === "Medium" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                          }`}>
                            Risk: {machine.predictedFailureRisk}
                          </span>
                          <span className="block font-sans font-semibold text-slate-500 truncate">
                            Downtime: <strong className="font-mono text-slate-800">{machine.downtimePercent}%</strong>
                          </span>
                          <span className="block text-[10px] text-rose-600">
                            Downtime Loss: <strong>${(machine.revenueLossDueToDowntime/1000).toFixed(0)}K/Wk</strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/********************************************
           * TAB 5: WORKFORCE & SHIFTS
           ********************************************/}
          {activeTab === "workforce" && (
            <div id="tab-workforce" className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                
                {/* Burnout risk gauge */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-3">Staff Burnout Forecast</h3>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="font-mono text-3xl font-bold text-amber-600">{workforce.burnoutRiskPercent}% Risk</span>
                      <span className="text-xs text-slate-500">Night-shift critical</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-normal mt-3">
                      High absent indices are flagged in: <strong>{workforce.highAbsenteeismUnits.join(", ")}</strong>. Nurse overtime payroll contributes <strong>${workforce.overtimeCostMonthly.toLocaleString()}</strong> monthly.
                    </p>
                  </div>
                  
                  <div className="bg-amber-50 rounded-lg p-3 text-[11px] font-medium text-amber-900 border border-amber-200 mt-4">
                    <strong>Shift Warning:</strong> Overtime costs are rising due to high occupancy. Redistributing shift planning of general beds reduces index risk.
                  </div>
                </div>

                {/* Payroll Overtime monitor */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">Shift Cost Analytics</h3>
                  
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500">Daily cost per Nurse allocation:</span>
                      <span className="text-slate-900 font-bold">${workforce.costPerNurseDaily}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500">Average Shift Overhead Rate:</span>
                      <span className="text-slate-900 font-bold">${workforce.costPerShiftDaily}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500">Monthly Nurse Overtime Cost:</span>
                      <span className="text-rose-605 text-rose-600 font-bold">${workforce.overtimeCostMonthly.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Staff to Patient Ratio Benchmark:</span>
                      <span className="text-emerald-700 font-bold font-sans text-xs">{workforce.nurseToPatientRatio}</span>
                    </div>
                  </div>
                </div>

                {/* Tactical shift advice */}
                <div className="bg-slate-900 text-white p-5 rounded-2xl relative overflow-hidden flex flex-col justify-between">
                  <div className="absolute top-0 right-0 h-20 w-20 bg-emerald-500/10 rounded-full" />
                  
                  <div className="space-y-2">
                    <span className="text-[10px] tracking-widest text-emerald-400 font-bold uppercase block font-mono">Shift Scheduling Advisor</span>
                    <h4 className="text-sm font-bold">Recommended Scheduling Adjustment</h4>
                    <p className="text-[11px] text-slate-300 leading-normal font-sans">
                      Redistributing ICU evening block workloads reduces staff fatigue burnout hazard index. Authorized schedules are synced directly to central ERP.
                    </p>
                  </div>

                  <button
                    onClick={() => handleToggleDecisionAction("dec-nurse", workforce.burnoutRiskPercent < 15)}
                    className="w-full mt-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-3 rounded-lg text-xs transition-colors uppercase cursor-pointer"
                  >
                    Authorize Overtime Reductions
                  </button>
                </div>

              </div>

            </div>
          )}

          {/********************************************
           * TAB 6: STRATEGIC SIMULATION LAB
           ********************************************/}
          {activeTab === "simulation" && (
            <div id="tab-strategic-simulation" className="space-y-6">
              
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
                <span className="absolute top-4 right-4 bg-purple-50 text-purple-850 px-3 py-1 text-xs font-bold rounded-full uppercase">Digital Twin Modeling Enabled</span>
                
                <h2 className="text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-1.5">
                  <Cpu className="h-5 w-5 text-purple-600" /> Executive Strategic Simulation Lab
                </h2>
                <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-normal">
                  Toggle variables to predict monthly capital returns, staffing stress fluctuations, and patient bed overflow statistics. Models run instantly based on standard historical parameters.
                </p>
              </div>

              {/* Slider variables configuration matrix layout */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* 1. Control sliders */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                  <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase border-b border-slate-100 pb-2">Variables Matrix</h3>
                  
                  {/* Slider 1: OPD volume */}
                  <div className="space-y-1.5 text-xs text-slate-700">
                    <div className="flex justify-between items-center font-semibold">
                      <span>Outpatient Load Increase:</span>
                      <span className="font-mono font-bold text-slate-900">+{simInput.opdLoadIncreasePercent}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="50" 
                      value={simInput.opdLoadIncreasePercent} 
                      onChange={(e) => setSimInput(prev => ({ ...prev, opdLoadIncreasePercent: Number(e.target.value) }))}
                      className="w-full accent-purple-600 h-1 rounded" 
                    />
                    <span className="text-[10px] text-slate-400 block leading-tight">Increases outpatient pharmacy revenues but spikes OPD delays.</span>
                  </div>

                  {/* Slider 2: Bed additions */}
                  <div className="space-y-1.5 text-xs text-slate-700">
                    <div className="flex justify-between items-center font-semibold">
                      <span>Add General Patient Beds:</span>
                      <span className="font-mono font-bold text-slate-900">+{simInput.bedsAddedCount} beds</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      value={simInput.bedsAddedCount} 
                      onChange={(e) => setSimInput(prev => ({ ...prev, bedsAddedCount: Number(e.target.value) }))}
                      className="w-full accent-purple-600 h-1 rounded" 
                    />
                    <span className="text-[10px] text-slate-400 block leading-tight">Reduces general bed occupancy margins. Adds minor clinical staff costs.</span>
                  </div>

                  {/* Toggle: New ICU Wing layout */}
                  <div className="flex items-center justify-between text-xs text-slate-700 border-t border-b border-slate-100 py-3.5 font-semibold">
                    <div>
                      <span>Deploy Temporary ICU Wing:</span>
                      <span className="text-[10px] text-slate-400 block font-normal leading-tight mt-0.5">Allows severe cardiorespiratory intake pipeline.</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={simInput.newIcuWingAdded} 
                        onChange={(e) => setSimInput(prev => ({ ...prev, newIcuWingAdded: e.target.checked }))}
                        className="sr-only peer" 
                      />
                      <div className="w-9 h-5 bg-slate-250 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600" />
                    </label>
                  </div>

                  {/* Slider 3: Staff Overtime compression */}
                  <div className="space-y-1.5 text-xs text-slate-700">
                    <div className="flex justify-between items-center font-semibold">
                      <span>Nurse Overtime Compression:</span>
                      <span className="font-mono font-bold text-slate-900">-{simInput.nurseOvertimeReducedPercent}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="50" 
                      value={simInput.nurseOvertimeReducedPercent} 
                      onChange={(e) => setSimInput(prev => ({ ...prev, nurseOvertimeReducedPercent: Number(e.target.value) }))}
                      className="w-full accent-purple-600 h-1 rounded" 
                    />
                    <span className="text-[10px] text-slate-400 block leading-tight">Cuts operational overheads but risks nurse shift stress.</span>
                  </div>

                  {/* Slider 4: Surgical Scheduler Speedups */}
                  <div className="space-y-1.5 text-xs text-slate-700">
                    <div className="flex justify-between items-center font-semibold">
                      <span>Surgical capacity optimizer:</span>
                      <span className="font-mono font-bold text-slate-900">+{simInput.surgeryCapacityIncreasePercent}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="30" 
                      value={simInput.surgeryCapacityIncreasePercent} 
                      onChange={(e) => setSimInput(prev => ({ ...prev, surgeryCapacityIncreasePercent: Number(e.target.value) }))}
                      className="w-full accent-purple-600 h-1 rounded" 
                    />
                    <span className="text-[10px] text-slate-400 block leading-tight">Optimizes premium margins inside surgical suite schedules.</span>
                  </div>

                </div>

                {/* 2. Simulation Results output display */}
                <div className="lg:col-span-2 bg-slate-950 text-white rounded-2xl p-6 shadow-xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center border-b border-slate-850 border-slate-800 pb-3 mb-4">
                      <span className="text-[10px] font-bold text-slate-400 font-mono tracking-widest uppercase">EBITDA Projection Calculations</span>
                      <span className="flex items-center gap-1.5 text-[9px] font-bold text-purple-400 uppercase">
                        {isSimulating ? "Modeling..." : "Complete ✓"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      {/* Cost margin */}
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-850">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block font-mono">Net EBITDA Impact</span>
                        <div className="flex items-baseline gap-1 mt-1.5">
                          <span className={`font-mono text-2xl font-bold ${simResult && simResult.profitImpactMonthly >= 0 ? "text-emerald-400" : "text-rose-455 text-rose-500"}`}>
                            {simResult && simResult.profitImpactMonthly >= 0 ? "+" : ""}${simResult ? simResult.profitImpactMonthly.toLocaleString() : "0"}/mo
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-2">Expected incremental change to overall operational EBITDA margins.</p>
                      </div>

                      {/* Capital return score */}
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-850">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block font-mono">Capital ROI Forecast</span>
                        <div className="flex items-baseline gap-1 mt-1.5">
                          <span className="font-mono text-2xl font-bold text-purple-400">
                            {simResult ? simResult.roiEstimatePercent : "0"}% Est
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-2">Estimated capital return rate over overall deployment overhead limits.</p>
                      </div>

                      {/* Wait time impact */}
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-850">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block font-mono">Admission Wait Reduction</span>
                        <div className="flex items-baseline gap-1 mt-1.5">
                          <span className="font-mono text-2xl font-bold text-slate-200">
                            {simResult ? simResult.patientWaitTimeReductionMinutes : "0"} mins
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-2 font-medium text-slate-400">Lowers general emergency and admission sorting bottleneck wait queues.</p>
                      </div>

                      {/* Staff shift loading index */}
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-850">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">Workforce Stress Footprint</span>
                        <div className="text-[11px] font-semibold text-amber-400 font-sans mt-2 uppercase tracking-wide">
                          {simResult ? simResult.staffingImpactText : "Calculating..."}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-2">Describes clinical fatigue indices corresponding to overtime restrictions.</p>
                      </div>

                    </div>

                    {/* Qualitative paragraph summary */}
                    <div className="mt-5 p-3.5 bg-slate-900 rounded-xl border border-slate-800 text-xs text-slate-300">
                      <strong className="text-slate-200 uppercase tracking-wider text-[10px] block mb-1">Chief advisory prediction narrative:</strong>
                      {simResult ? simResult.explanation : "Please wait while simulation runs..."}
                    </div>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-850 border-slate-800 flex justify-between items-center text-xs">
                    <span className="text-slate-400">Values represent an idealized clinical twin standard system model.</span>
                    <button 
                      onClick={() => handleSendChatMessage(`Explain how adding ${simInput.bedsAddedCount} beds and reducing overtime by ${simInput.nurseOvertimeReducedPercent}% impacts ICU capacity.`)}
                      className="bg-purple-600 hover:bg-purple-500 text-white font-bold py-1.5 px-3 rounded-lg text-[11px] uppercase tracking-wide transition-colors cursor-pointer"
                    >
                      Analyze simulation with AI Advisor
                    </button>
                  </div>
                </div>

              </div>

              {/* SAVED SIMULATIONS RUN VAULT (FIRESTORE) */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <div className="flex items-center space-x-2">
                    <span className="h-2 w-2 rounded-full bg-purple-600 animate-pulse" />
                    <h3 className="font-sans text-xs font-bold tracking-tight text-slate-900 uppercase">
                      Strategic Run Vault (Firestore Cloud Integration)
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                    {user ? "Cloud Active" : "Local Sessions Only"}
                  </span>
                </div>

                {!user ? (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/60 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-800">Standard Identity Verification required</p>
                      <p className="text-[11px] text-slate-500 max-w-xl">
                        Authorize your corporate executive credentials to save, recall, and share custom simulation layouts securely through Firestore.
                      </p>
                    </div>
                    <button
                      onClick={handleSignIn}
                      className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold py-1.5 px-3 rounded-lg cursor-pointer shadow-sm transition-all"
                    >
                      Authorize Google Account
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Save Current Run */}
                    <div className="rounded-xl border border-purple-100 bg-purple-50/20 p-4 space-y-3">
                      <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">Save Active Live Setup</p>
                      <div className="flex gap-3 max-w-xl">
                        <input
                          type="text"
                          placeholder="E.g., Q3 ICU Capacity Buffers, High-growth OPD Clinic"
                          value={newSimName}
                          onChange={(e) => setNewSimName(e.target.value)}
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                        />
                        <button
                          onClick={handleSaveSimulation}
                          disabled={isSavingSim || !newSimName.trim()}
                          className="rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold px-4 py-1.5 cursor-pointer shadow-sm transition-all shrink-0"
                        >
                          {isSavingSim ? "Saving..." : "Commit Simulation Run"}
                        </button>
                      </div>
                    </div>

                    {/* Saved Runs List */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold text-slate-500 block uppercase tracking-wide">Stored Configurations ({savedSimulationsList.length})</h4>
                      
                      {isFetchingSims ? (
                        <p className="text-xs text-slate-400 font-mono">Syncing trials from Firestore cluster...</p>
                      ) : savedSimulationsList.length === 0 ? (
                        <p className="text-xs text-slate-400">No saved simulation configurations found. Design a scenario above and save it to keep a record.</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {savedSimulationsList.map((sim) => (
                            <div key={sim.id} className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between hover:border-purple-200 transition-all bg-slate-50/50">
                              <div className="space-y-2">
                                <div className="flex justify-between items-start gap-2">
                                  <strong className="text-xs font-extrabold text-slate-800 line-clamp-1 block">{sim.name}</strong>
                                  <button
                                    onClick={() => handleDeleteSimulation(sim.id)}
                                    className="text-slate-400 hover:text-rose-600 font-bold text-xs"
                                    title="Delete this record"
                                  >
                                    ✕
                                  </button>
                                </div>
                                <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10px] text-slate-500">
                                  <div>OPD Vol: <strong className="text-slate-700">+{sim.opdLoadIncreasePercent}%</strong></div>
                                  <div>Beds: <strong className="text-slate-700">+{sim.bedsAddedCount}</strong></div>
                                  <div>ICU Wing: <strong className="text-slate-700">{sim.newIcuWingAdded ? "Yes" : "No"}</strong></div>
                                  <div>Overtime: <strong className="text-slate-700">-{sim.nurseOvertimeReducedPercent}%</strong></div>
                                  <div>Surgery: <strong className="text-slate-700">+{sim.surgeryCapacityIncreasePercent}%</strong></div>
                                </div>
                              </div>

                              <div className="border-t border-slate-100 pt-3 mt-3 flex justify-between items-center">
                                <span className="font-mono text-[11px] font-bold text-emerald-600">
                                  +${sim.result?.profitImpactMonthly?.toLocaleString() || "0"}/mo EBITDA
                                </span>
                                <button
                                  onClick={() => handleRestoreSimulation(sim)}
                                  className="text-[10px] font-bold text-purple-600 hover:text-purple-700 cursor-pointer uppercase tracking-tight"
                                >
                                  Load coordinates
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/********************************************
           * TAB 7: PATIENT SURVEYS & REPUTATION SENTIMENT
           ********************************************/}
          {activeTab === "sentiment" && (
            <div id="tab-patient-experience" className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                
                {/* Sentiment card */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">Net Promoter Score (NPS)</h3>
                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="font-mono text-3xl font-bold text-slate-900">{sentiment.npsScore}</span>
                    <span className="text-xs text-emerald-600 font-semibold uppercase">Excellent Patient Sentiment</span>
                  </div>
                  
                  <div className="mt-4 space-y-2 text-xs font-medium">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Online Reputation index:</span>
                      <span className="text-slate-850 font-bold">{sentiment.onlineReputationRating} / 5.0 Stars</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-mono">Payer billing complaint rate:</span>
                      <span className="text-slate-850 font-bold">{sentiment.billingComplaintRatePercent}% of counts</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Doctor-Patient communication communication score:</span>
                      <span className="text-slate-850 font-bold">{sentiment.doctorCommunicationRating} / 10 index</span>
                    </div>
                  </div>
                </div>

                {/* Qualitative patient review tags */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">Interactive Waiting Experience</h3>
                  
                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-500 font-sans">Admission wait Sentiment:</span>
                      <span className="text-red-650 text-red-600 font-bold uppercase">{sentiment.waitingTimeSentiment}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Frustration risk spikes warning level:</span>
                      <span className="text-amber-600 font-bold uppercase">{sentiment.frustrationRisk}</span>
                    </div>

                    <div className="p-3 bg-red-50 text-red-900 border border-red-150 border-red-100 rounded-lg text-[11px] leading-tight">
                      <strong>Reputation Alert:</strong> Average delays of over 42 minutes are dragging negative sentiment counts inside general care wait logs.
                    </div>
                  </div>
                </div>

                {/* Patient Sentiment Recommender advice layout */}
                <div className="bg-slate-900 text-white p-5 rounded-2xl relative overflow-hidden flex flex-col justify-between">
                  <div className="absolute top-0 right-0 h-20 w-20 bg-emerald-500/10 rounded-full" />
                  
                  <div className="space-y-2">
                    <span className="text-[10px] tracking-widest text-emerald-400 font-bold uppercase block font-mono animate-pulse">Patient Sentiment Intel</span>
                    <h4 className="text-sm font-bold">Recommended Mitigation Action</h4>
                    <p className="text-[11px] text-slate-300 leading-normal font-sans">
                      Deploying direct outpatient checkin terminals reduces queuing peaks of OPD billing operations index completely.
                    </p>
                  </div>

                  <button
                    onClick={() => handleSendChatMessage("How can we improve general care wait times to boost NPS?")}
                    className="w-full mt-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-3 rounded-lg text-xs transition-colors uppercase cursor-pointer"
                  >
                    Analyze NPS with AI
                  </button>
                </div>

              </div>

            </div>
          )}

          {/********************************************
           * TAB 8: CYBERSECURITY & COMPLIANCE CENTER
           ********************************************/}
          {activeTab === "compliance" && (
            <div id="tab-compliance" className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Threat monitor widgets */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm font-semibold text-xs col-span-2 space-y-4">
                  <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">HIPAA Governance & Encryption Parameters</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border-b border-slate-100 pb-3">
                      <span className="text-[10px] text-slate-400 block uppercase">Audit Compliance Score</span>
                      <span className="font-mono text-xl font-bold text-emerald-600">{cybersecurity.auditComplianceScorePercent}% Audit</span>
                    </div>

                    <div className="border-b border-slate-100 pb-3">
                      <span className="text-[10px] text-slate-400 block uppercase font-mono">AES-256 Storage protection Status:</span>
                      <span className="text-slate-900 font-bold block mt-1">{cybersecurity.encryptionStatus}</span>
                    </div>

                    <div className="border-b border-slate-100 pb-3">
                      <span className="text-[10px] text-slate-400 block uppercase text-rose-500">Ransomware threat danger limits:</span>
                      <span className="font-mono text-lg font-bold text-slate-900">{cybersecurity.ransomwareRiskScore} / 100</span>
                    </div>

                    <div className="border-b border-slate-100 pb-3">
                      <span className="text-[10px] text-slate-400 block uppercase">Outpatient clinic HIPAA Mode</span>
                      <span className="text-emerald-700 font-bold block mt-1">{cybersecurity.hipaaComplianceStatus} (Protected)</span>
                    </div>
                  </div>
                </div>

                {/* Threat telemetry logs */}
                <div className="bg-slate-950 text-white p-5 rounded-2xl relative overflow-hidden flex flex-col justify-between font-mono text-[10px] space-y-4">
                  <div>
                    <span className="text-[9px] text-emerald-400 tracking-widest uppercase block font-bold">API Threat Sentinel logs</span>
                    
                    <div className="mt-4 space-y-2 text-slate-400">
                      <div className="flex justify-between border-b border-slate-900 pb-1.5">
                        <span>Failed database authorizations:</span>
                        <span className="text-slate-200">{cybersecurity.failedLoginAttemptsCount} login alerts</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-900 pb-1.5">
                        <span>Data Access Violations count:</span>
                        <span className="text-slate-200">{cybersecurity.dataAccessViolationsCount} levels</span>
                      </div>
                      <div className="flex justify-between pb-1.5">
                        <span>Suspicious API queries blocked:</span>
                        <span className="text-rose-400 font-bold">{cybersecurity.apiThreatCount} indicators</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-2 bg-slate-900/60 rounded border border-slate-800 text-[9px] leading-tight text-slate-400">
                    IDPS Firewall monitoring remains in live enforcement mode.
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* Core warning footer describing scope bounds */}
          <footer className="pt-6 border-t border-slate-200 text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center">
            MedCommand Executive Operating System — Secured Platform Preview Layer
          </footer>

        </main>

        {/********************************************
         * 4. CEO AI ASSISTANT SIDE PANEL DRAWER
         ********************************************/}
        <section 
          id="assistant-side-drawer" 
          className={`fixed inset-y-0 right-0 z-50 w-96 bg-slate-900 text-slate-100 border-l border-slate-850 border-slate-800 shadow-2xl flex flex-col justify-between transform transition-transform duration-300 ease-in-out ${
            isChatOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          {/* Header */}
          <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="h-4 w-4 text-emerald-400 animate-pulse" />
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white leading-none">AI Boardroom Advisor</h3>
                <span className="text-[9px] text-slate-400 uppercase tracking-widest font-mono font-bold">Gemini-3.5-Flash Active</span>
              </div>
            </div>
            <button 
              onClick={() => setIsChatOpen(false)}
              className="text-slate-400 hover:text-white font-mono text-sm uppercase px-2 py-1 rounded hover:bg-slate-800 cursor-pointer"
            >
              [Close]
            </button>
          </div>

          {/* Quick context questions to query right away */}
          <div className="px-4 py-2 bg-slate-950/40 border-b border-slate-850 border-slate-800">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Boardroom Quick Enquiries</span>
            <div className="flex flex-wrap gap-1.5">
              <button 
                onClick={() => handleSendChatMessage("What is today's EBITDA forecast and cost anomalies?")}
                className="text-[9px] bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold px-2 py-1 rounded truncate max-w-[170px] cursor-pointer"
                title="Saves manual calculation of margins"
              >
                EBITDA Margin anomalies & risks?
              </button>
              <button 
                onClick={() => handleSendChatMessage("How can we resolve the high 92% ICU occupancy risk?")}
                className="text-[9px] bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold px-2 py-1 rounded truncate max-w-[170px] cursor-pointer"
              >
                ICU bottleneck solutions?
              </button>
              <button 
                onClick={() => handleSendChatMessage("Explain failure risk on Diagnostic X-Ray.")}
                className="text-[9px] bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold px-2 py-1 rounded truncate max-w-[170px] cursor-pointer"
              >
                Radiology failure downtime impact?
              </button>
            </div>
          </div>

          {/* Message List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {chatMessages.map((msg) => (
              <div 
                key={msg.id} 
                className={`flex flex-col max-w-[85%] ${
                  msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
                }`}
              >
                <div 
                  className={`p-3 rounded-2xl text-xs leading-normal leading-relaxed ${
                    msg.role === "user" 
                      ? "bg-emerald-600 text-white rounded-tr-none" 
                      : "bg-slate-850 text-slate-200 border border-slate-800 rounded-tl-none"
                  }`}
                >
                  <p className="whitespace-pre-line font-medium">{msg.text}</p>
                </div>
                <span className="text-[9px] text-slate-500 font-mono mt-1 px-1">{msg.timestamp}By MedCommand AI</span>
              </div>
            ))}

            {isAiResponding && (
              <div className="mr-auto flex items-center space-x-1.5 bg-slate-850 border border-slate-800 p-3 rounded-xl rounded-tl-none max-w-[70%]">
                <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                <span className="text-[10px] text-slate-400 font-mono font-medium pl-1.5 uppercase">Analyzing Telemetry...</span>
              </div>
            )}
            
            <div ref={chatBottomRef} />
          </div>

          {/* Input Panel */}
          <div className="p-4 bg-slate-950 border-t border-slate-850 border-slate-800">
            <div className="relative">
              <input
                type="text"
                placeholder="Ex. Analyze radiology downtime impact..."
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2 px-3.5 pr-10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
              <button 
                onClick={() => handleSendChatMessage()}
                className="absolute right-1.5 top-1.5 p-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
              >
                <Send className="h-3 w-3" />
              </button>
            </div>
            <div className="text-[9px] text-slate-500 mt-2 font-mono flex items-center gap-1 leading-none">
              <Info className="h-3 w-3 shrink-0" />
              <span>Questions reference live hospital telemetry automatically.</span>
            </div>
          </div>

        </section>

      </div>

    </div>
  );
}
