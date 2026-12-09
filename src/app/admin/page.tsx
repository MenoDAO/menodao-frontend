"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { adminApi } from "@/lib/admin-api";
import { NorthStar } from "./components/care-intelligence/NorthStar";
import { CareLoop } from "./components/care-intelligence/CareLoop";
import { CareLoopHealth } from "./components/care-intelligence/CareLoopHealth";
import {
  ActionCenter,
  DataHealth,
  ExperimentsPanel,
  GeographyAndAcquisition,
  MembershipIntelligence,
  MembershipPanels,
  ObservedFacts,
  OperationsPanel,
  PatientImpact,
  SecondaryMetrics,
  Sustainability,
  TargetsPanel,
  AppointmentsPanel,
  TimeToCare,
} from "./components/care-intelligence/Panels";
import { daysAgoIso, startOfMonthIso } from "./components/care-intelligence/format";
import { Loader2 } from "lucide-react";

const PRESETS = [
  { id: "month", label: "This month" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "180", label: "6 months" },
  { id: "365", label: "12 months" },
] as const;

export default function CareIntelligencePage() {
  const [preset, setPreset] = useState<(typeof PRESETS)[number]["id"]>("month");
  const [county, setCounty] = useState("");

  const range = useMemo(() => {
    const to = new Date().toISOString();
    if (preset === "month") return { from: startOfMonthIso(), to };
    const days = Number(preset);
    return { from: daysAgoIso(days), to };
  }, [preset]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "care-intelligence", range.from, range.to, county],
    queryFn: () =>
      adminApi.getCareIntelligence({
        from: range.from,
        to: range.to,
        county: county || undefined,
      }),
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Care Intelligence</h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-400">
            Review care delivery trends, follow-up gaps, and recent changes.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex rounded-lg border border-gray-700 bg-gray-800 p-1">
            {PRESETS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={preset === opt.id}
                onClick={() => setPreset(opt.id)}
                className={`min-h-9 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                  preset === opt.id
                    ? "bg-emerald-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <input
            value={county}
            onChange={(e) => setCounty(e.target.value)}
            placeholder="Filter county"
            aria-label="Filter county"
            className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white"
          />
          <Link
            href="/admin/data-room"
            className="rounded-lg border border-emerald-500/40 px-3 py-2 text-center text-sm text-emerald-300 hover:bg-emerald-500/10"
          >
            Impact data room
          </Link>
        </div>
      </header>

      {isLoading && (
        <div role="status" className="flex items-center gap-3 py-8 text-sm text-gray-300">
          <Loader2 aria-hidden className="size-5 animate-spin text-emerald-400" />
          Loading care data
        </div>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-500/40 bg-red-500/10 p-4">
          <div>
            <p className="text-sm font-semibold text-red-200">Care data could not load</p>
            <p className="mt-1 text-sm text-red-300">{error.message}</p>
          </div>
          <button type="button" onClick={() => void refetch()} className="min-h-10 rounded-md border border-red-400/50 px-3 text-sm font-medium text-red-200 hover:bg-red-500/20 focus-visible:outline-2 focus-visible:outline-red-300">
            Try again
          </button>
        </div>
      )}

      {!isLoading && !error && !data && (
        <div className="rounded-xl border border-gray-700 p-5">
          <p className="font-medium text-white">No care data to display</p>
          <p className="mt-1 text-sm text-gray-300">Try a different date range or clear the county filter.</p>
        </div>
      )}

      {data && (
        <>
          <NorthStar data={data.northStar} />
          <SecondaryMetrics data={data.secondary} />
          <CareLoop data={data} />
          <CareLoopHealth rows={data.careLoopHealth} />
          <PatientImpact data={data} />
          <MembershipPanels data={data} />
          <MembershipIntelligence data={data.membership} />
          <div className="grid gap-4 lg:grid-cols-2">
            <TimeToCare data={data.timeToCare} />
            <OperationsPanel data={data.operations} />
          </div>
          <AppointmentsPanel data={data.appointments} />
          <GeographyAndAcquisition data={data} />
          <ActionCenter items={data.actionCenter} />
          <ObservedFacts facts={data.observedFacts} />
          <Sustainability data={data.sustainability} />
          <DataHealth data={data.dataHealth} />
          <TargetsPanel />
          <ExperimentsPanel />
        </>
      )}
    </div>
  );
}
