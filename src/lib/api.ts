export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
export const ML_URL =
  process.env.NEXT_PUBLIC_ML_URL || "http://localhost:8001";
export const OPT_URL =
  process.env.NEXT_PUBLIC_OPT_URL || "http://localhost:8002";

export interface DepartmentSummary {
  id: number;
  name: string;
  occupiedBeds: number;
  totalBeds: number;
  activeDoctors: number;
  queueLength: number;
  avgWaitMins: number;
}

export interface ForecastPoint {
  timestamp: string;
  hour_offset: number;
  expected_demand: number;
  expected_wait_time: number;
  expected_occupancy_pct: number;
}

export interface ForecastResponse {
  department_id: number;
  generated_at: string;
  model_source: string;
  horizon_hours: number;
  forecast: ForecastPoint[];
}

export interface OptimizationRecommendation {
  resource: string;
  action: string;
  quantity: number;
  source_department: string;
  capacity_gain: number;
  expected_improvement: string;
}

export interface OptimizeResponse {
  department_id: number;
  solver_status: string;
  predicted_demand: number;
  current_capacity: number;
  projected_capacity: number;
  unmet_demand: number;
  recommendations: OptimizationRecommendation[];
}

export interface AlertItem {
  id: number;
  department: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  message: string;
  timestamp: string;
  acknowledged: boolean;
}

export const DEMO_DEPARTMENTS: DepartmentSummary[] = [
  {
    id: 1,
    name: "Emergency (ER)",
    occupiedBeds: 26,
    totalBeds: 30,
    activeDoctors: 6,
    queueLength: 14,
    avgWaitMins: 34,
  },
  {
    id: 2,
    name: "Intensive Care (ICU)",
    occupiedBeds: 18,
    totalBeds: 20,
    activeDoctors: 5,
    queueLength: 3,
    avgWaitMins: 12,
  },
  {
    id: 3,
    name: "Cardiology",
    occupiedBeds: 15,
    totalBeds: 24,
    activeDoctors: 4,
    queueLength: 7,
    avgWaitMins: 21,
  },
  {
    id: 4,
    name: "Pediatrics",
    occupiedBeds: 11,
    totalBeds: 22,
    activeDoctors: 4,
    queueLength: 5,
    avgWaitMins: 16,
  },
];

export const DEMO_ALERTS: AlertItem[] = [
  {
    id: 101,
    department: "Emergency (ER)",
    severity: "HIGH",
    message: "Bed occupancy at 87% — predicted surge in next 2 hours.",
    timestamp: "2 mins ago",
    acknowledged: false,
  },
  {
    id: 102,
    department: "Intensive Care (ICU)",
    severity: "HIGH",
    message: "Only 2 ICU beds remaining; consider step-down transfers.",
    timestamp: "11 mins ago",
    acknowledged: false,
  },
  {
    id: 103,
    department: "Cardiology",
    severity: "MEDIUM",
    message: "Queue length above 5 patients; 1 float doctor recommended.",
    timestamp: "24 mins ago",
    acknowledged: true,
  },
];

async function fetchWithTimeout<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 3500
): Promise<T> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(id);
  }
}

export async function fetchForecast(
  departmentId: number,
  horizonHours = 8
): Promise<{ data: ForecastResponse; isLive: boolean }> {
  try {
    const data = await fetchWithTimeout<ForecastResponse>(`${ML_URL}/forecast`, {
      method: "POST",
      body: JSON.stringify({
        department_id: departmentId,
        forecast_horizon_hours: horizonHours,
      }),
    });
    return { data, isLive: true };
  } catch {
    const now = new Date();
    const forecast: ForecastPoint[] = Array.from(
      { length: horizonHours },
      (_, idx) => {
        const ts = new Date(now.getTime() + (idx + 1) * 3600 * 1000);
        const wave = Math.sin((ts.getHours() - 7) * (Math.PI / 12));
        const demand = Math.max(
          8,
          Math.round((16 + departmentId * 3 + wave * 7) * 10) / 10
        );
        const wait = Math.round((10 + demand * 1.15) * 10) / 10;
        const occ = Math.min(98, Math.round(demand * 2.6));
        return {
          timestamp: ts.toISOString(),
          hour_offset: idx + 1,
          expected_demand: demand,
          expected_wait_time: wait,
          expected_occupancy_pct: occ,
        };
      }
    );
    return {
      data: {
        department_id: departmentId,
        generated_at: now.toISOString(),
        model_source: "demo_fallback",
        horizon_hours: horizonHours,
        forecast,
      },
      isLive: false,
    };
  }
}

export async function runOptimization(
  departmentId: number,
  predictedDemand: number,
  currentCapacity: number
): Promise<{ data: OptimizeResponse; isLive: boolean }> {
  try {
    const data = await fetchWithTimeout<OptimizeResponse>(`${OPT_URL}/optimize`, {
      method: "POST",
      body: JSON.stringify({
        department_id: departmentId,
        predicted_demand: predictedDemand,
        current_capacity: currentCapacity,
        available_resources: [
          {
            resource_type: "doctor",
            source_department: "Outpatient Clinic",
            available_count: 3,
            capacity_per_unit: 6,
            cost_weight: 15,
          },
          {
            resource_type: "bed",
            source_department: "General Ward B",
            available_count: 8,
            capacity_per_unit: 1,
            cost_weight: 5,
          },
        ],
      }),
    });
    return { data, isLive: true };
  } catch {
    const demandInt = Math.ceil(predictedDemand);
    const deficit = Math.max(0, demandInt - currentCapacity);
    const recs: OptimizationRecommendation[] =
      deficit > 0
        ? [
            {
              resource: "doctor",
              action: "reallocate_1_doctor",
              quantity: 1,
              source_department: "Outpatient Clinic",
              capacity_gain: 6,
              expected_improvement:
                "Adds 6 patient capacity; est. wait time -12 mins",
            },
            {
              resource: "bed",
              action: `reallocate_${Math.min(4, deficit)}_bed`,
              quantity: Math.min(4, deficit),
              source_department: "General Ward B",
              capacity_gain: Math.min(4, deficit),
              expected_improvement: `Adds ${Math.min(
                4,
                deficit
              )} patient capacity; est. wait time -8 mins`,
            },
          ]
        : [];

    const added = recs.reduce((acc, r) => acc + r.capacity_gain, 0);
    return {
      data: {
        department_id: departmentId,
        solver_status: "OPTIMAL (Demo)",
        predicted_demand: demandInt,
        current_capacity: currentCapacity,
        projected_capacity: currentCapacity + added,
        unmet_demand: Math.max(0, demandInt - (currentCapacity + added)),
        recommendations: recs,
      },
      isLive: false,
    };
  }
}
