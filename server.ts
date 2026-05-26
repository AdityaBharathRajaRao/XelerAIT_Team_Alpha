import express, { Request, Response } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Initialize Express app
const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy initialize Gemini API to avoid crashes if API key is not present
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY environment variable is not configured in Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// -------------------------------------------------------------
// CORE BUSINESS STATE (Hospital Executive Intelligence Dataset)
// -------------------------------------------------------------
const INITIAL_HOSPITAL_STATE = {
  financial: {
    revenueToday: 185200, // in USD
    monthlyRevenue: 5460000,
    operatingCostDaily: 124500,
    operatingCostMonthly: 3680000,
    netProfitMargin: 32.6, // %
    cashFlowStatus: "Healthy (Free cash flow +$1.2M)",
    outstandingClaims: 1420000,
    costPerPatient: 2450,
    revenueLeakagePercent: 4.8,
    arpoB: 4100, // Average Revenue Per Occupied Bed ($)
  },
  operations: {
    bedOccupancyPercent: 82.4,
    icuCapacityPercent: 92.0,
    opdLoad: 850, // Outpatient Daily Load
    emergencyLoad: 112,
    surgeryUtilizationPercent: 86.5,
    averageWaitingTimeMinutes: 42,
    staffAvailabilityPercent: 94.2,
    machineUtilizationPercent: 88.0,
  },
  quality: {
    patientSatisfactionScore: 88.4, // out of 100
    readmissionRatePercent: 7.2,
    infectionRatePercent: 1.1,
    criticalRiskAlertsCount: 3,
    complaintEscalationsCount: 2,
  },
  predictions: {
    predictedIcuOverloadPercent: 95.0,
    predictedIcuOverloadReason: "Projected influx of seasonal cardiorespiratory admissions tomorrow",
    expectedRevenueThisMonth: 5850000,
    staffShortageForecast: "High Risk in Emergency & ICU Night Shifts (Next 48 Hours)",
    predictedBedShortageCount: 14,
    pharmacyStockoutRiskPercent: 12.5,
    revenueLeakageRisk: 260000,
  },
  infrastructureCosts: [
    { category: "Electricity & Grid", dailyCost: 8500, monthlyCost: 255000, trend: "up", utilization: "Peak load between 1PM - 4PM (HVAC)" },
    { category: "Oxygen & Cryo Supply", dailyCost: 4200, monthlyCost: 126000, trend: "stable", utilization: "92% storage level, steady clinical use" },
    { category: "Water & Waste Utilities", dailyCost: 2100, monthlyCost: 63000, trend: "down", utilization: "Recycling unit is active, savings: 15%" },
    { category: "HVAC Climate Filtration", dailyCost: 3400, monthlyCost: 102000, trend: "stable", utilization: "Constant HEPA filtration in OT & ICU" },
    { category: "IT Infrastructure & Backup", dailyCost: 6200, monthlyCost: 186000, trend: "stable", utilization: "SaaS & secure local storage operating at 48%" },
    { category: "AI & Server APIs", dailyCost: 500, monthlyCost: 15000, trend: "up", utilization: "Real-time query processing load" },
    { category: "Cybersecurity Compliance", dailyCost: 2800, monthlyCost: 84000, trend: "stable", utilization: "IDS & microsegmentation firewalls" },
    { category: "Leasing & Heavy Contracts", dailyCost: 15000, monthlyCost: 450000, trend: "stable", utilization: "Fixed recurring payments" }
  ],
  equipment: [
    { id: "eq-mri", name: "MRI System 3 Tesla", department: "Radiology", maintenanceCostPerMachine: 12500, downtimePercent: 3.4, maintenanceFrequencyPerYear: 4, revenueLossDueToDowntime: 45000, predictedFailureRisk: "Medium", amcRenewalDate: "2026-08-15", mtbfHours: 720 },
    { id: "eq-ct", name: "CT Scanner Multi-Slice", department: "Radiology", maintenanceCostPerMachine: 14200, downtimePercent: 1.8, maintenanceFrequencyPerYear: 4, revenueLossDueToDowntime: 32000, predictedFailureRisk: "Low", amcRenewalDate: "2026-11-02", mtbfHours: 950 },
    { id: "eq-xr", name: "Premium Digital X-Ray", department: "Radiology", maintenanceCostPerMachine: 3400, downtimePercent: 4.8, maintenanceFrequencyPerYear: 2, revenueLossDueToDowntime: 15000, predictedFailureRisk: "High", amcRenewalDate: "2026-06-18", mtbfHours: 340 },
    { id: "eq-vent", name: "ICU Ventilators (Batch A)", department: "Critical Care", maintenanceCostPerMachine: 850, downtimePercent: 0.8, maintenanceFrequencyPerYear: 6, revenueLossDueToDowntime: 5000, predictedFailureRisk: "Low", amcRenewalDate: "2027-01-20", mtbfHours: 2400 },
    { id: "eq-mon", name: "Telemetry Monitors Suite", department: "Critical Care", maintenanceCostPerMachine: 1200, downtimePercent: 2.1, maintenanceFrequencyPerYear: 3, revenueLossDueToDowntime: 8800, predictedFailureRisk: "Medium", amcRenewalDate: "2026-07-05", mtbfHours: 1200 },
    { id: "eq-ot", name: "Anesthesia Workstation Pro", department: "Surgical Suite", maintenanceCostPerMachine: 9500, downtimePercent: 0.5, maintenanceFrequencyPerYear: 4, revenueLossDueToDowntime: 60000, predictedFailureRisk: "Low", amcRenewalDate: "2026-10-10", mtbfHours: 1800 },
    { id: "eq-lab", name: "Immunoassay Analyzer", department: "Diagnostics", maintenanceCostPerMachine: 6200, downtimePercent: 7.2, maintenanceFrequencyPerYear: 6, revenueLossDueToDowntime: 22000, predictedFailureRisk: "High", amcRenewalDate: "2026-06-03", mtbfHours: 280 }
  ],
  departments: [
    { department: "Emergency & Trauma", revenue: 860000, operatingCost: 710000, profitMargin: 17.4, patientVolume: 2450, occupancyPercent: 88.0 },
    { department: "Critical Care (ICU)", revenue: 1450000, operatingCost: 1020000, profitMargin: 29.6, patientVolume: 320, occupancyPercent: 92.0 },
    { department: "Cardiology", revenue: 1120000, operatingCost: 680000, profitMargin: 39.2, patientVolume: 580, occupancyPercent: 78.5 },
    { department: "General Surgery", revenue: 1280000, operatingCost: 790000, profitMargin: 38.2, patientVolume: 410, occupancyPercent: 84.0 },
    { department: "Pediatrics", revenue: 450000, operatingCost: 380000, profitMargin: 15.5, patientVolume: 1200, occupancyPercent: 62.0 },
    { department: "Radiology & Imaging", revenue: 980000, operatingCost: 450000, profitMargin: 54.0, patientVolume: 3100, occupancyPercent: 72.0 },
    { department: "OPD Clinic", revenue: 780000, operatingCost: 520000, profitMargin: 33.3, patientVolume: 18500, occupancyPercent: 0 }
  ],
  workforce: {
    costPerNurseDaily: 340,
    costPerShiftDaily: 620,
    overtimeCostMonthly: 148000,
    staffUtilizationPercent: 88.5,
    attritionRiskPercent: 12.4,
    burnoutRiskPercent: 18.2,
    hiringNeedsForecastCount: 24,
    nurseToPatientRatio: "1:4 General, 1:1 ICU",
    highAbsenteeismUnits: ["Emergency Night Shift", "ICU Ward B"]
  },
  sentiment: {
    npsScore: 78,
    complaintTrend: "decreasing" as const,
    onlineReputationRating: 4.6,
    waitingTimeSentiment: "Negative" as const,
    billingComplaintRatePercent: 1.8,
    doctorCommunicationRating: 9.1,
    frustrationRisk: "Medium" as const
  },
  cybersecurity: {
    failedLoginAttemptsCount: 14,
    dataAccessViolationsCount: 0,
    ransomwareRiskScore: 12,
    apiThreatCount: 2,
    auditComplianceScorePercent: 98.4,
    hipaaComplianceStatus: "Compliant" as const,
    encryptionStatus: "AES-256 Enabled & Audited"
  },
  decisions: [
    {
      id: "dec-icu",
      insight: "ICU expected at 95% capacity tomorrow due to seasonal cardiorespiratory arrivals",
      businessImpact: "Risk of emergency turnaways, average delay increasing by 110 minutes, lost intake pipeline",
      suggestedAction: "Open 6 temporary high-dependency ICU overflow beds & adjust clinical staff shifts",
      financialImpactValue: 85000,
      severity: "Red",
      category: "ICU",
      actionApplied: false
    },
    {
      id: "dec-mri",
      insight: "Premium Digital X-Ray downtime is raising risk. Expected critical hardware degradation",
      businessImpact: "Loss of $15,000 radiology revenue per week + patient wait time delay spikes",
      suggestedAction: "Schedule emergency preventive recalibration & replace high-wear mechanical parts",
      financialImpactValue: 24000,
      severity: "Orange",
      category: "Equipment",
      actionApplied: false
    },
    {
      id: "dec-nurse",
      insight: "Nurse overtime rising 18.2% monthly, causing burnout risk and swelling operational cost structure",
      businessImpact: "Swelling payroll expenses and high turnover threat in core critical departments",
      suggestedAction: "Redistribute swing-shift schedules & initiate temporary pool nursing pipeline",
      financialImpactValue: 48000,
      severity: "Yellow",
      category: "Workforce",
      actionApplied: false
    },
    {
      id: "dec-claims",
      insight: "Outstanding insurance claims spike to $1.42M due to recent payer verification system failures",
      businessImpact: "Revenue leakage of 4.8% and localized dry-up of direct monthly operational cash flows",
      suggestedAction: "Trigger targeted automated payer pre-authorizations under MedCommand precheck API",
      financialImpactValue: 120000,
      severity: "Red",
      category: "Financial",
      actionApplied: false
    }
  ],
  alerts: [
    { id: "alt-1", title: "ICU Critical Cap Priority Warning", severity: "critical", department: "Critical Care", timestamp: "09:42 AM", description: "ICU capability reached 92% occupancy. Bed availability current score: 4." },
    { id: "alt-2", title: "X-Ray Temperature Anomaly Detect", severity: "high", department: "Radiology & Imaging", timestamp: "10:15 AM", description: "Digital X-Ray tube thermal index exceeded 85°C. Critical error risk." },
    { id: "alt-3", title: "Emergency Queue Delay Spike", severity: "medium", department: "Emergency Services", timestamp: "11:05 AM", description: "Average patient wait duration crossed 45 minutes on general sorting." }
  ],
  monthlyTrend: [
    { month: "Jan", revenue: 5120000, cost: 3510000, profit: 1610000, patientCount: 22100 },
    { month: "Feb", revenue: 5200000, cost: 3550000, profit: 1650000, patientCount: 23200 },
    { month: "Mar", revenue: 5380000, cost: 3610000, profit: 1770000, patientCount: 24500 },
    { month: "Apr", revenue: 5310000, cost: 3640000, profit: 1670000, patientCount: 23900 },
    { month: "May (Est)", revenue: 5460000, cost: 3680000, profit: 1780000, patientCount: 25432 }
  ]
};

// In-Memory store for the active hospital instance
let activeState = JSON.parse(JSON.stringify(INITIAL_HOSPITAL_STATE));

// -------------------------------------------------------------
// REST API ROUTES
// -------------------------------------------------------------

// Get Current State
app.get("/api/metrics", (req: Request, res: Response) => {
  res.json(activeState);
});

// Post action execution to toggle a CEO Decision
app.post("/api/metrics/action", (req: Request, res: Response) => {
  const { decisionId, applied } = req.body;
  const decision = activeState.decisions.find((d: any) => d.id === decisionId);
  
  if (!decision) {
    return res.status(404).json({ error: "Decision option not found" });
  }

  // Toggle state
  decision.actionApplied = applied;

  if (applied) {
    // Apply financial benefits & operations reduction
    if (decisionId === "dec-icu") {
      activeState.operations.icuCapacityPercent = 84.0; // Dropped ICU overload hazard
      activeState.operations.averageWaitingTimeMinutes = Math.max(15, activeState.operations.averageWaitingTimeMinutes - 12);
      activeState.financial.revenueToday += 18000;
      activeState.quality.patientSatisfactionScore = Math.min(100, Number((activeState.quality.patientSatisfactionScore + 2.5).toFixed(1)));
    } else if (decisionId === "dec-mri") {
      activeState.equipment.find((e: any) => e.id === "eq-xr").predictedFailureRisk = "Low";
      activeState.equipment.find((e: any) => e.id === "eq-xr").downtimePercent = 1.2;
      activeState.financial.operatingCostMonthly += 5000; // Maintenance expense
      activeState.financial.operatingCostDaily += 160;
      activeState.financial.revenueToday += 24000; // Recaptured operational radiology revenue
    } else if (decisionId === "dec-nurse") {
      activeState.workforce.overtimeCostMonthly -= 48000;
      activeState.workforce.burnoutRiskPercent -= 4.5;
      activeState.financial.operatingCostMonthly -= 48000;
    } else if (decisionId === "dec-claims") {
      activeState.financial.outstandingClaims -= 120000;
      activeState.financial.revenueLeakagePercent = Math.max(1.0, Number((activeState.financial.revenueLeakagePercent - 1.8).toFixed(1)));
      activeState.financial.monthlyRevenue += 120000;
    }
  } else {
    // Revert state
    if (decisionId === "dec-icu") {
      activeState.operations.icuCapacityPercent = 92.0;
      activeState.operations.averageWaitingTimeMinutes = 42;
      activeState.financial.revenueToday -= 18000;
      activeState.quality.patientSatisfactionScore = 88.4;
    } else if (decisionId === "dec-mri") {
      activeState.equipment.find((e: any) => e.id === "eq-xr").predictedFailureRisk = "High";
      activeState.equipment.find((e: any) => e.id === "eq-xr").downtimePercent = 4.8;
      activeState.financial.operatingCostMonthly -= 5000;
      activeState.financial.operatingCostDaily -= 160;
      activeState.financial.revenueToday -= 24000;
    } else if (decisionId === "dec-nurse") {
      activeState.workforce.overtimeCostMonthly += 48000;
      activeState.workforce.burnoutRiskPercent += 4.5;
      activeState.financial.operatingCostMonthly += 48000;
    } else if (decisionId === "dec-claims") {
      activeState.financial.outstandingClaims += 120000;
      activeState.financial.revenueLeakagePercent = 4.8;
      activeState.financial.monthlyRevenue -= 120000;
    }
  }

  // Recalculate monthly net profit margin based on revenues & costs
  const monthlyProfit = activeState.financial.monthlyRevenue - activeState.financial.operatingCostMonthly;
  activeState.financial.netProfitMargin = Number(((monthlyProfit / activeState.financial.monthlyRevenue) * 100).toFixed(1));

  res.json({ success: true, activeState });
});

// Reset simulation metrics back to master template
app.post("/api/metrics/reset", (req: Request, res: Response) => {
  activeState = JSON.parse(JSON.stringify(INITIAL_HOSPITAL_STATE));
  res.json({ success: true, activeState });
});

// Dynamic "What If" Strategic Simulation Engine
app.post("/api/simulation", (req: Request, res: Response) => {
  const {
    opdLoadIncreasePercent,
    bedsAddedCount,
    newIcuWingAdded,
    nurseOvertimeReducedPercent,
    surgeryCapacityIncreasePercent
  } = req.body;

  // Let's run a math-based clinical strategic simulation standard model
  let profitImpactMonthly = 0;
  let costImpactMonthly = 0;
  let patientWaitTimeReductionMinutes = 0;
  let staffImpactText = "";
  let roiEstimatePercent = 0;

  // 1. OPD Increase impact: More OPD increases general pharmacy & OPD revenues, but adds queue cost and loads
  if (opdLoadIncreasePercent > 0) {
    const freshOPDVolume = 18500 * (opdLoadIncreasePercent / 100);
    const addedOpdRevenue = freshOPDVolume * 85; // average OPD spend
    const addedOpdCost = freshOPDVolume * 45; // average clinic cost
    profitImpactMonthly += (addedOpdRevenue - addedOpdCost);
    costImpactMonthly += addedOpdCost;
    patientWaitTimeReductionMinutes -= (opdLoadIncreasePercent / 5); // increases wait time relative to surge
  }

  // 2. Addition of general beds: lowers bed occupancy, raises operational capacity & allows more ICU triage
  if (bedsAddedCount > 0) {
    const constructionCostAmortized = bedsAddedCount * 800; // Monthly lease & staff overhead per added bed
    const additionalBedRevenue = bedsAddedCount * 4100 * 0.7 * 5; // assumes 70% occupancy, 5 day average staying, $4100 ARPOB
    profitImpactMonthly += (additionalBedRevenue - constructionCostAmortized);
    costImpactMonthly += constructionCostAmortized;
    patientWaitTimeReductionMinutes += Math.min(12, bedsAddedCount * 0.35); // lowers admission backlog delays
  }

  // 3. New Dedicated ICU Wing: Adds significant high-margin capacity, avoids transfers
  if (newIcuWingAdded) {
    const wingMonthlyRevenue = 280000;
    const wingMonthlyOperatingCost = 145000;
    profitImpactMonthly += (wingMonthlyRevenue - wingMonthlyOperatingCost);
    costImpactMonthly += wingMonthlyOperatingCost;
    patientWaitTimeReductionMinutes += 15; // huge workflow improvement
    staffImpactText += "Alleviates nurse overload instantly in ICU Ward B. ";
  }

  // 4. Overtime Reduction: saves monthly overhead but requires efficient scheduling or temporary pool hires
  if (nurseOvertimeReducedPercent > 0) {
    const savedOvertimePaidMonthly = 148000 * (nurseOvertimeReducedPercent / 100);
    // Supposing temporary scheduler optimization costs 18% of savings
    const schedulerSoftwareCost = savedOvertimePaidMonthly * 0.18;
    profitImpactMonthly += (savedOvertimePaidMonthly - schedulerSoftwareCost);
    costImpactMonthly += (schedulerSoftwareCost - savedOvertimePaidMonthly);
    staffImpactText += `Reduces night-shift nursing burnout index by ${Math.floor(nurseOvertimeReducedPercent * 0.8)}%. `;
  }

  // 5. Surgery Capacity Optimization: improves high-value theatre utilization
  if (surgeryCapacityIncreasePercent > 0) {
    // Surgery Revenue is a premium margin contributor
    const addedSurgicalCasesRevenue = (1280000 * (surgeryCapacityIncreasePercent / 100)) * 0.9;
    const addedOperatingEnablerCosts = addedSurgicalCasesRevenue * 0.45;
    profitImpactMonthly += (addedSurgicalCasesRevenue - addedOperatingEnablerCosts);
    costImpactMonthly += addedOperatingEnablerCosts;
  }

  // Aggregate stats
  const totalInvestmentAmount = (newIcuWingAdded ? 120000 : 0) + (bedsAddedCount * 1500) + (opdLoadIncreasePercent * 200);
  roiEstimatePercent = totalInvestmentAmount > 0 
    ? Number((((profitImpactMonthly * 12) / totalInvestmentAmount) * 100).toFixed(1)) 
    : 24.5;
  
  if (staffImpactText === "") {
    staffImpactText = "Balanced. No immediate scheduling risk anomalies predicted.";
  }

  // Generate a standard expert narrative describing the executive recommendation
  let explanation = `This simulator projection predicts a NET monthly financial shift of $${Math.floor(profitImpactMonthly).toLocaleString()} to MedCommand's EBITDA margins. `;
  if (newIcuWingAdded) {
    explanation += "Adding a dedicated ICU wing effectively captures high-value clinical demand that was previously rejected due to the 92% ICU saturation ceiling. ";
  }
  if (nurseOvertimeReducedPercent > 30) {
    explanation += "A drastic overtime compression rate of >30% could trigger short-term nurse scheduling bottlenecks without a corresponding digital pool scheduling system.";
  } else {
    explanation += "The modeled adjustments are estimated to yield robust capital returns while driving patient wait duration limits down significantly.";
  }

  res.json({
    profitImpactMonthly: Math.round(profitImpactMonthly),
    costImpactMonthly: Math.round(costImpactMonthly),
    staffingImpactText: staffImpactText,
    patientWaitTimeReductionMinutes: Math.max(-15, Math.min(35, Math.round(patientWaitTimeReductionMinutes))),
    roiEstimatePercent: Number(Math.max(-10, Math.min(250, roiEstimatePercent)).toFixed(1)),
    explanation
  });
});

// Boardroom Report PDF/Excel simulation exporter
app.get("/api/report/download", (req: Request, res: Response) => {
  const dateFormatted = new Date().toISOString().split("T")[0];
  
  const reportPayload = `================================================================================
MEDCOMMAND AI — BOARDROOM EXECUTIVE BRIEFING REPORT
DATE GENERATED: ${dateFormatted}
PREPARED FOR: Chief Executive Officer, Hospital Board of Trustees
CLASSIFICATION: CONFIDENTIAL — PROPRIETARY ENTERPRISE INTEL
================================================================================

1. EXECUTIVE FINANCIAL STATEMENTS
----------------------------------
Monthly Revenue Level: $${activeState.financial.monthlyRevenue.toLocaleString()}
Operating Expenses Level: $${activeState.financial.operatingCostMonthly.toLocaleString()}
Net Operating Profit margin: ${activeState.financial.netProfitMargin}%
Outstanding Insurance Receivables: $${activeState.financial.outstandingClaims.toLocaleString()}
Cost per Retained Patient Intake: $${activeState.financial.costPerPatient}
ARPOB (Avg Revenue/Occupied Bed): $${activeState.financial.arpoB.toLocaleString()}
Revenue Leakage Rate: ${activeState.financial.revenueLeakagePercent}%

2. HOSPITAL OPERATIONS SATURATION MAP
-------------------------------------
Bed Occupancy Index: ${activeState.operations.bedOccupancyPercent}%
ICU Saturated Status: ${activeState.operations.icuCapacityPercent}%
Outpatient Clinic Patient Load: ${activeState.operations.opdLoad} / Daily
Emergency Department Load Count: ${activeState.operations.emergencyLoad} / Daily
Surgical Suite Scheduling efficiency: ${activeState.operations.surgeryUtilizationPercent}%
Average Admission Delay Wait: ${activeState.operations.averageWaitingTimeMinutes} mins
Staff Daily Availability: ${activeState.operations.staffAvailabilityPercent}%

3. REAL-TIME THREAT COMPLIANCE REVIEW
-------------------------------------
HIPAA Audit Compliance Score: ${activeState.cybersecurity.auditComplianceScorePercent}%
Operational Security Mode: ${activeState.cybersecurity.hipaaComplianceStatus}
Encryption Framework: ${activeState.cybersecurity.encryptionStatus}
Active Ransomware Danger Index: ${activeState.cybersecurity.ransomwareRiskScore}/100
Suspicious API Access Threats: ${activeState.cybersecurity.apiThreatCount}

4. OUTSTANDING EXECUTIVE SYSTEM ALERTS
-------------------------------------
${activeState.alerts.map((a: any, i: number) => `[ALERT #${i+1}] ${a.title} (${a.severity.toUpperCase()})
   Dept: ${a.department} | Time: ${a.timestamp}
   Scope: ${a.description}`).join("\n\n")}

5. CEO COMMAND DECISIONS MATRIX (Applied vs Outstanding)
--------------------------------------------------------
${activeState.decisions.map((d: any) => `* Recommendation: "${d.insight}"
  Strategic Impact Estimate: ${d.businessImpact}
  Applied Status: ${d.actionApplied ? "[YES - SOLUTION ACTIVE]" : "[NO - OUTSTANDING ACTION]"}
  Financial EBITDA Contribution Cap: $${d.financialImpactValue.toLocaleString()}`).join("\n\n")}

--------------------------------------------------------------------------------
MEDCOMMAND OPERATIONS GROUP AI COMMAND ENGINE — ENTERPRISE BI
All data represents live telemetry modeled under hospital security frameworks.
================================================================================
`;

  res.setHeader("Content-Disposition", `attachment; filename="MedCommand_Executive_Brief_${dateFormatted}.txt"`);
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.send(reportPayload);
});

// Google Sheets Telemetry Exporter
app.post("/api/export-sheets", async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Google OAuth access token." });
  }
  const accessToken = authHeader.substring(7);

  try {
    const dateFormatted = new Date().toISOString().split("T")[0];
    
    // 1. Create a brand new Google Spreadsheet dynamically
    const createResponse = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        properties: {
          title: `MedCommand AI CEO Boardroom Briefing - ${dateFormatted}`
        }
      })
    });

    if (!createResponse.ok) {
      const errText = await createResponse.text();
      console.error("Google Sheets Create Error:", errText);
      throw new Error(`Google Sheets creation failed: ${errText}`);
    }

    const spreadsheet = await createResponse.json() as any;
    const spreadsheetId = spreadsheet.spreadsheetId;
    const spreadsheetUrl = spreadsheet.spreadsheetUrl;

    // 2. Format operational telemetry ledger
    const rows = [
      ["MEDCOMMAND AI — BOARDROOM EXECUTIVE BRIEFING PORTAL"],
      ["Date Generated", dateFormatted],
      ["Classification", "CONFIDENTIAL — PROPRIETARY ENTERPRISE INTEL"],
      [],
      ["1. EXECUTIVE BOARDROOM FINANCIALS", "Value"],
      ["Revenue Today", `$${activeState.financial.revenueToday.toLocaleString()}`],
      ["Monthly EBITDA Revenue", `$${activeState.financial.monthlyRevenue.toLocaleString()}`],
      ["Daily Operating Cost", `$${activeState.financial.operatingCostDaily.toLocaleString()}`],
      ["Monthly Operating Cost", `$${activeState.financial.operatingCostMonthly.toLocaleString()}`],
      ["Net Operating Profit Margin", `${activeState.financial.netProfitMargin}%`],
      ["Outstanding Insurance Claims", `$${activeState.financial.outstandingClaims.toLocaleString()}`],
      ["Revenue Leakage Rate", `${activeState.financial.revenueLeakagePercent}%`],
      ["ARPOB (Avg revenue per occupied bed)", `$${activeState.financial.arpoB.toLocaleString()}`],
      [],
      ["2. HOSPITAL OPERATIONS MATRIX", "Value"],
      ["Bed Occupancy Index", `${activeState.operations.bedOccupancyPercent}%`],
      ["ICU Saturated Capacity", `${activeState.operations.icuCapacityPercent}%`],
      ["Outpatient (OPD) Daily Load", activeState.operations.opdLoad],
      ["Emergency Department Daily Load", activeState.operations.emergencyLoad],
      ["Surgical Suite Booking Utilization", `${activeState.operations.surgeryUtilizationPercent}%`],
      ["Average Admission Wait Delay", `${activeState.operations.averageWaitingTimeMinutes} mins`],
      ["Staff Daily Availability", `${activeState.operations.staffAvailabilityPercent}%`],
      [],
      ["3. DEPARTMENTAL REVENUE & PERFORMANCE", "Revenue ($)", "Operating Cost ($)", "Profit Margin (%)", "Patient Volume"],
      ...activeState.departments.map((d: any) => [
        d.department,
        d.revenue,
        d.operatingCost,
        d.profitMargin,
        d.patientVolume
      ]),
      [],
      ["4. DECISIONS STATUS IN CONSOLE", "Insight", "Clinical Suggestion", "EBITDA Benefit ($)", "Applied Status"],
      ...activeState.decisions.map((d: any) => [
        d.category,
        d.insight,
        d.suggestedAction,
        d.financialImpactValue,
        d.actionApplied ? "Solution Active" : "Outstanding decision"
      ])
    ];

    // 3. Write data rows to the newly created Spreadsheet
    const writeResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1?valueInputOption=RAW`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        range: "Sheet1!A1",
        majorDimension: "ROWS",
        values: rows
      })
    });

    if (!writeResponse.ok) {
      const errText = await writeResponse.text();
      console.error("Google Sheets Update Error:", errText);
      throw new Error(`Google Sheets writing failed: ${errText}`);
    }

    res.json({ success: true, url: spreadsheetUrl, spreadsheetId });
  } catch (error: any) {
    console.error("Google Sheets Export Endpoint Error:", error);
    res.status(500).json({ error: error.message || "An error occurred during Google Sheets export" });
  }
});

// Gemini Assistant Proxy Endpoint
app.post("/api/gemini/chat", async (req: Request, res: Response) => {
  const { messages, userContextInput } = req.body;
  
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Messages array is required." });
  }

  try {
    const ai = getGeminiClient();

    // Prepare systemic clinical intelligence assistant instruction
    const systemPrompt = `You are the MedCommand AI Executive Advisor, an elite healthcare operations and finance business analyst. 
Your core user is the Hospital CEO. Keep your answers bulletproof, boardroom-ready, professional, objective, and quantitative. Not clinical advice, but executive, strategic, operations, and EBITDA-driven.

Here are the hospital's live telemetry metrics of today to answer based on:
1. Financial: Daily revenue $${activeState.financial.revenueToday.toLocaleString()}, Monthly $${activeState.financial.monthlyRevenue.toLocaleString()}, Net Profit Margin ${activeState.financial.netProfitMargin}%, Cash Flow: "${activeState.financial.cashFlowStatus}", Claims outstanding $${activeState.financial.outstandingClaims.toLocaleString()}, Revenue leakage ${activeState.financial.revenueLeakagePercent}%.
2. Saturated Operations: Bed occupancy ${activeState.operations.bedOccupancyPercent}%, ICU Cap ${activeState.operations.icuCapacityPercent}%, Daily OPD clinic load ${activeState.operations.opdLoad}, Surgery Suite booking utilization ${activeState.operations.surgeryUtilizationPercent}%, Average wait time ${activeState.operations.averageWaitingTimeMinutes} minutes.
3. Equipment Maintenance: ${activeState.equipment.length} heavy diagnostic units. High danger risk failure predicted for: ${activeState.equipment.filter((e: any) => e.predictedFailureRisk === "High").map((e: any) => e.name).join(", ") || "None currently"}.
4. Workforce Burnout Risk: ${activeState.workforce.burnoutRiskPercent}%, Monthly Overtime Payroll cost $${activeState.workforce.overtimeCostMonthly.toLocaleString()}, Staffing Ratio: "${activeState.workforce.nurseToPatientRatio}".
5. Security Compliance: Audit compliance score ${activeState.cybersecurity.auditComplianceScorePercent}%.

Incorporate these exact live context figures seamlessly into your advisory. Direct the CEO to concrete actions showing financial EBITDA impact vs risk alleviation. Use Markdown for structuring advice elegantly with clear bullets. Avoid long generalities. Give immediate operational solutions. Keep the tone executive, dignified, and supportive of Hospital profitability, compliance, and patient care.`;

    // Package conversation payload
    // Filter messages to adhere strictly to content parts
    const contentHistory = messages.map((m: any) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }]
    }));

    // Generate output with gemini-3.5-flash
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contentHistory,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
      }
    });

    const replyText = response.text || "I was unable to retrieve a response from the intelligence module. Please review your active system parameters.";
    res.json({ message: replyText });

  } catch (error: any) {
    console.error("Gemini Assistant Error: ", error);
    // Return friendly advice with the core metrics or helpful error
    res.json({
      message: `**[SYSTEM INTELLIGENCE SERVICE MODE]** 
Thank you for contacting MedCommand AI. I am operating in **Local Advisory Mode** right now.

*Executive Brief Advice based on Live Telemetry:*
- **ICU Bed Critical Peak:** Your ICU sits at **${activeState.operations.icuCapacityPercent}% capacity**. A 95% overload is forecasted for tomorrow. You must immediately authorize opening the temporary high-dependency overflow beds (Est. EBITDA Recovery: **+$85,000**).
- **Radiology Revenue Preservation:** The Premium Digital X-Ray machine's risk of failure is currently **High (MTBF: 340 hours)**. Recalibrating this unit immediately avoids a pending weekly radiology intake loss of **$15,000**.
- **Claims Dry-up:** Authorize MedCommand API pre-checks to release **$120,000** of outstanding insurance receivables.

*(API Detail: ${error.message || "Please check that your GEMINI_API_KEY is configured in Settings > Secrets to enable complete conversational analysis."})*`
    });
  }
});

// -------------------------------------------------------------
// VITE AND STATIC ASSETS SERVING MIDDLEWARE
// -------------------------------------------------------------
async function bootstrapServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Boostrapping Server with Vite hot middleware support.");
  } else {
    // Production Mode serving compiled SPA Bundle
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Bootstrapping Server with static compiled production files.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MEDCOMMAND AI server fully operational on http://localhost:${PORT}`);
  });
}

bootstrapServer().catch((e) => {
  console.error("Critical Failure Bootstrapping MedCommand AI server: ", e);
});
