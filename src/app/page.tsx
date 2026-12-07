"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Activity,
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  Clock,
  Cpu,
  RefreshCw,
  Stethoscope,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import {
  AlertItem,
  DEMO_ALERTS,
  DEMO_DEPARTMENTS,
  DepartmentSummary,
  ForecastResponse,
  OptimizeResponse,
  fetchForecast,
  runOptimization,
} from "@/lib/api";

export default function HospitalDashboard() {
  const [departments] = useState<DepartmentSummary[]>(DEMO_DEPARTMENTS);
  const [selectedDeptId, setSelectedDeptId] = useState<number>(1);
  const [alerts, setAlerts] = useState<AlertItem[]>(DEMO_ALERTS);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [forecastLive, setForecastLive] = useState<boolean>(false);
  const [optimization, setOptimization] = useState<OptimizeResponse | null>(
    null
  );
  const [optLive, setOptLive] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [appliedActions, setAppliedActions] = useState<Record<string, boolean>>(
    {}
  );

  const selectedDept =
    departments.find((d) => d.id === selectedDeptId) || departments[0];

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    const fcResult = await fetchForecast(selectedDeptId, 8);
    setForecast(fcResult.data);
    setForecastLive(fcResult.isLive);

    const peakDemand = Math.max(
      ...fcResult.data.forecast.map((p) => p.expected_demand),
      selectedDept.queueLength + 10
    );
    const currentCapacity = Math.max(
      10,
      selectedDept.totalBeds - selectedDept.occupiedBeds + selectedDept.activeDoctors * 3
    );

    const optResult = await runOptimization(
      selectedDeptId,
      peakDemand,
      currentCapacity
    );
    setOptimization(optResult.data);
    setOptLive(optResult.isLive);
    setAppliedActions({});
    setLoading(false);
  }, [selectedDeptId, selectedDept]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const totalBeds = departments.reduce((s, d) => s + d.totalBeds, 0);
  const occupiedBeds = departments.reduce((s, d) => s + d.occupiedBeds, 0);
  const occupancyPct = Math.round((occupiedBeds / totalBeds) * 100);
  const totalQueue = departments.reduce((s, d) => s + d.queueLength, 0);
  const avgWait = Math.round(
    departments.reduce((s, d) => s + d.avgWaitMins, 0) / departments.length
  );
  const activeAlertsCount = alerts.filter((a) => !a.acknowledged).length;

  const maxDemand = forecast
    ? Math.max(...forecast.forecast.map((f) => f.expected_demand), 1)
    : 1;

  const handleAcknowledgeAlert = (id: number) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a))
    );
  };

  const handleApplyRecommendation = (action: string) => {
    setAppliedActions((prev) => ({ ...prev, [action]: true }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                Hospital Resource Optimization
              </h1>
              <p className="text-xs text-slate-400">
                ML Demand Forecasting &amp; OR-Tools CP-SAT Allocation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                forecastLive && optLive
                  ? "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30"
                  : "bg-amber-500/10 text-amber-300 ring-amber-500/30"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  forecastLive && optLive ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {forecastLive && optLive
                ? "Live Microservices"
                : "Demo Mode (Local Services Offline)"}
            </span>

            <select
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>

            <button
              onClick={loadAnalytics}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="Total Bed Occupancy"
            value={`${occupancyPct}%`}
            subtitle={`${occupiedBeds} / ${totalBeds} beds occupied`}
            icon={<BedDouble className="h-5 w-5 text-sky-400" />}
          />
          <KpiCard
            title="Active Patient Queue"
            value={String(totalQueue)}
            subtitle="Across 4 departments"
            icon={<Users className="h-5 w-5 text-indigo-400" />}
          />
          <KpiCard
            title="Avg Wait Time"
            value={`${avgWait} min`}
            subtitle="Hospital-wide average"
            icon={<Clock className="h-5 w-5 text-amber-400" />}
          />
          <KpiCard
            title="Active Alerts"
            value={String(activeAlertsCount)}
            subtitle={
              activeAlertsCount > 0
                ? "Requires staff attention"
                : "All alerts acknowledged"
            }
            icon={<AlertTriangle className="h-5 w-5 text-rose-400" />}
          />
        </section>

        {/* ML Forecast + OR-Tools Optimizer */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* ML Forecast Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">
                  8-Hour ML Demand Forecast — {selectedDept.name}
                </h2>
              </div>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                {forecast?.model_source || "loading..."}
              </span>
            </div>

            {forecast ? (
              <div className="space-y-4">
                <div className="flex h-48 items-end gap-2 pt-4">
                  {forecast.forecast.map((point) => {
                    const heightPct = Math.max(
                      12,
                      Math.round((point.expected_demand / maxDemand) * 100)
                    );
                    const hourLabel = new Date(
                      point.timestamp
                    ).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                    return (
                      <div
                        key={point.hour_offset}
                        className="group flex flex-1 flex-col items-center gap-1.5"
                      >
                        <span className="text-[11px] font-medium text-slate-300">
                          {Math.round(point.expected_demand)}
                        </span>
                        <div className="flex w-full flex-1 items-end">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all group-hover:from-emerald-500 group-hover:to-teal-300"
                            title={`Demand: ${point.expected_demand} pts/hr | Wait: ${point.expected_wait_time}m`}
                          />
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {hourLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-400">
                  Bars show predicted hourly patient arrivals. Peak predicted
                  wait time:{" "}
                  <span className="font-medium text-slate-200">
                    {Math.max(
                      ...forecast.forecast.map((p) => p.expected_wait_time)
                    ).toFixed(1)}{" "}
                    mins
                  </span>
                  .
                </p>
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center text-sm text-slate-400">
                Loading ML forecast...
              </div>
            )}
          </div>

          {/* OR-Tools Optimization Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="h-5 w-5 text-sky-400" />
                <h2 className="text-base font-semibold text-white">
                  OR-Tools Resource Allocation
                </h2>
              </div>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-sky-300">
                {optimization?.solver_status || "SOLVING"}
              </span>
            </div>

            {optimization ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-950/70 p-3 text-center">
                  <div>
                    <div className="text-xs text-slate-400">Peak Demand</div>
                    <div className="text-lg font-semibold text-white">
                      {optimization.predicted_demand}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">
                      Current Capacity
                    </div>
                    <div className="text-lg font-semibold text-amber-300">
                      {optimization.current_capacity}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">
                      Projected Capacity
                    </div>
                    <div className="text-lg font-semibold text-emerald-400">
                      {optimization.projected_capacity}
                    </div>
                  </div>
                </div>

                {optimization.recommendations.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    Current capacity is sufficient for predicted demand. No
                    reallocation needed.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {optimization.recommendations.map((rec) => {
                      const isApplied = appliedActions[rec.action];
                      return (
                        <div
                          key={rec.action}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5 rounded-lg bg-sky-500/15 p-2 text-sky-400">
                              {rec.resource === "doctor" ? (
                                <Stethoscope className="h-4 w-4" />
                              ) : (
                                <BedDouble className="h-4 w-4" />
                              )}
                            </div>
                            <div>
                              <div className="text-sm font-medium text-white">
                                Reallocate {rec.quantity} {rec.resource}(s) from{" "}
                                <span className="text-sky-300">
                                  {rec.source_department}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400">
                                {rec.expected_improvement}
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() =>
                              handleApplyRecommendation(rec.action)
                            }
                            disabled={isApplied}
                            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                              isApplied
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-sky-600 text-white hover:bg-sky-500"
                            }`}
                          >
                            {isApplied ? "Applied" : "Apply"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center text-sm text-slate-400">
                Running CP-SAT solver...
              </div>
            )}
          </div>
        </section>

        {/* Department Status Table + Alerts */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-2">
            <h2 className="mb-4 text-base font-semibold text-white">
              Department Capacity &amp; Queue Status
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                    <th className="pb-3 font-medium">Department</th>
                    <th className="pb-3 font-medium">Beds</th>
                    <th className="pb-3 font-medium">Doctors</th>
                    <th className="pb-3 font-medium">Queue</th>
                    <th className="pb-3 font-medium">Avg Wait</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {departments.map((dept) => {
                    const pct = Math.round(
                      (dept.occupiedBeds / dept.totalBeds) * 100
                    );
                    return (
                      <tr
                        key={dept.id}
                        onClick={() => setSelectedDeptId(dept.id)}
                        className={`cursor-pointer transition hover:bg-slate-800/40 ${
                          dept.id === selectedDeptId ? "bg-slate-800/30" : ""
                        }`}
                      >
                        <td className="py-3 font-medium text-white">
                          {dept.name}
                        </td>
                        <td className="py-3">
                          <span className="text-slate-200">
                            {dept.occupiedBeds}/{dept.totalBeds}
                          </span>{" "}
                          <span
                            className={`text-xs ${
                              pct >= 85 ? "text-rose-400" : "text-slate-400"
                            }`}
                          >
                            ({pct}%)
                          </span>
                        </td>
                        <td className="py-3 text-slate-300">
                          {dept.activeDoctors}
                        </td>
                        <td className="py-3 text-slate-300">
                          {dept.queueLength}
                        </td>
                        <td className="py-3 text-slate-300">
                          {dept.avgWaitMins} min
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h2 className="mb-4 text-base font-semibold text-white">
              Operational Alerts
            </h2>
            <div className="space-y-3">
              {alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-3 ${
                    alert.acknowledged
                      ? "border-slate-800 bg-slate-950/40 opacity-60"
                      : "border-rose-500/30 bg-rose-500/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {alert.department}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {alert.timestamp}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{alert.message}</p>
                  {!alert.acknowledged && (
                    <button
                      onClick={() => handleAcknowledgeAlert(alert.id)}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-rose-300 hover:text-rose-200"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Acknowledge
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {title}
        </span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold text-white">{value}</div>
      <div className="mt-1 text-xs text-slate-400">{subtitle}</div>
    </div>
  );
}
