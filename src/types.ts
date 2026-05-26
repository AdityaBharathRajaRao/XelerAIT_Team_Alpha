export interface FinancialKPIs {
  revenueToday: number;
  monthlyRevenue: number;
  operatingCostDaily: number;
  operatingCostMonthly: number;
  netProfitMargin: number;
  cashFlowStatus: string;
  outstandingClaims: number;
  costPerPatient: number;
  revenueLeakagePercent: number;
  arpoB: number; // Average Revenue Per Occupied Bed
}

export interface OperationsKPIs {
  bedOccupancyPercent: number;
  icuCapacityPercent: number;
  opdLoad: number;
  emergencyLoad: number;
  surgeryUtilizationPercent: number;
  averageWaitingTimeMinutes: number;
  staffAvailabilityPercent: number;
  machineUtilizationPercent: number;
}

export interface QualitySafetyKPIs {
  patientSatisfactionScore: number;
  readmissionRatePercent: number;
  infectionRatePercent: number;
  criticalRiskAlertsCount: number;
  complaintEscalationsCount: number;
}

export interface AIPredictionKPIs {
  predictedIcuOverloadPercent: number;
  predictedIcuOverloadReason: string;
  expectedRevenueThisMonth: number;
  staffShortageForecast: string;
  predictedBedShortageCount: number;
  pharmacyStockoutRiskPercent: number;
  revenueLeakageRisk: number;
}

export interface InfrastructureCostCategory {
  category: string;
  dailyCost: number;
  monthlyCost: number;
  trend: "up" | "down" | "stable";
  utilization: string;
}

export interface EquipmentMaintenanceItem {
  id: string;
  name: string;
  department: string;
  maintenanceCostPerMachine: number;
  downtimePercent: number;
  maintenanceFrequencyPerYear: number;
  revenueLossDueToDowntime: number;
  predictedFailureRisk: "Low" | "Medium" | "High";
  amcRenewalDate: string;
  mtbfHours: number; // Mean Time Between Failures
}

export interface DepartmentFinancial {
  department: string;
  revenue: number;
  operatingCost: number;
  profitMargin: number;
  patientVolume: number;
  occupancyPercent: number;
}

export interface WorkforceKPIs {
  costPerNurseDaily: number;
  costPerShiftDaily: number;
  overtimeCostMonthly: number;
  staffUtilizationPercent: number;
  attritionRiskPercent: number;
  burnoutRiskPercent: number;
  hiringNeedsForecastCount: number;
  nurseToPatientRatio: string;
  highAbsenteeismUnits: string[];
}

export interface PatientExperienceSentiment {
  npsScore: number;
  complaintTrend: "increasing" | "decreasing" | "stable";
  onlineReputationRating: number;
  waitingTimeSentiment: "Positive" | "Neutral" | "Negative";
  billingComplaintRatePercent: number;
  doctorCommunicationRating: number;
  frustrationRisk: "Low" | "Medium" | "High";
}

export interface CybersecurityCompliance {
  failedLoginAttemptsCount: number;
  dataAccessViolationsCount: number;
  ransomwareRiskScore: number; // Out of 100
  apiThreatCount: number;
  auditComplianceScorePercent: number;
  hipaaComplianceStatus: "Compliant" | "Check Required" | "Breach Warn";
  encryptionStatus: string;
}

export interface DecisionCard {
  id: string;
  insight: string;
  businessImpact: string;
  suggestedAction: string;
  financialImpactValue: number;
  severity: "Green" | "Yellow" | "Orange" | "Red";
  category: "ICU" | "Equipment" | "Financial" | "Workforce" | "Operations";
  actionApplied?: boolean;
}

export interface AlertItem {
  id: string;
  title: string;
  severity: "low" | "medium" | "high" | "critical";
  department: string;
  timestamp: string;
  description: string;
}

export interface MonthlyTrendData {
  month: string;
  revenue: number;
  cost: number;
  profit: number;
  patientCount: number;
}

export interface HospitalState {
  financial: FinancialKPIs;
  operations: OperationsKPIs;
  quality: QualitySafetyKPIs;
  predictions: AIPredictionKPIs;
  infrastructureCosts: InfrastructureCostCategory[];
  equipment: EquipmentMaintenanceItem[];
  departments: DepartmentFinancial[];
  workforce: WorkforceKPIs;
  sentiment: PatientExperienceSentiment;
  cybersecurity: CybersecurityCompliance;
  decisions: DecisionCard[];
  alerts: AlertItem[];
  monthlyTrend: MonthlyTrendData[];
}

export interface SimulationInput {
  opdLoadIncreasePercent: number;
  bedsAddedCount: number;
  newIcuWingAdded: boolean;
  nurseOvertimeReducedPercent: number;
  surgeryCapacityIncreasePercent: number;
}

export interface SimulationResult {
  profitImpactMonthly: number;
  costImpactMonthly: number;
  staffingImpactText: string;
  patientWaitTimeReductionMinutes: number;
  roiEstimatePercent: number;
  explanation: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}
