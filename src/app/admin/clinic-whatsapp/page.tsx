"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2, Plus, Server, Smartphone } from "lucide-react";
import { adminApi, type AdminClinic, type ClinicNumber } from "@/lib/admin-api";
import { useAdminStore } from "@/lib/admin-store";
import {
  AdminClinicWhatsappModal,
  ClinicNumberBadge,
} from "@/components/whatsapp/AdminClinicWhatsapp";

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString() : "never";
}

/**
 * Every clinic's MenoAI WhatsApp number on the self-hosted gateway, with
 * gateway capacity, and the entry point for linking a new clinic number.
 */
export default function AdminClinicWhatsappPage() {
  const { admin } = useAdminStore();
  const canManage = admin?.role === "SUPER_ADMIN";
  const [picking, setPicking] = useState(false);
  const [clinicId, setClinicId] = useState("");
  const [linking, setLinking] = useState<{
    clinic: { id: string; name: string; whatsappNumber?: string | null };
    sessionId: string | null;
  } | null>(null);

  const numbers = useQuery({
    queryKey: ["admin", "openwa", "sessions"],
    queryFn: () => adminApi.listClinicNumbers(),
    refetchInterval: (query) =>
      (query.state.data ?? []).some((row) =>
        ["AWAITING_SCAN", "INITIALIZING"].includes(row.status),
      )
        ? 5000
        : 30000,
  });
  const shards = useQuery({
    queryKey: ["admin", "openwa", "shards"],
    queryFn: () => adminApi.listClinicNumberShards(),
    refetchInterval: 60000,
  });
  const clinics = useQuery({
    queryKey: ["admin", "clinics", "APPROVED"],
    queryFn: () => adminApi.listClinics("APPROVED"),
    enabled: picking,
  });

  const clinicsById = useMemo(() => {
    const map = new Map<string, AdminClinic>();
    for (const clinic of clinics.data ?? []) map.set(clinic.id, clinic);
    return map;
  }, [clinics.data]);
  const linkedClinicIds = useMemo(
    () =>
      new Set(
        (numbers.data ?? [])
          .map((row) => row.clinicId)
          .filter((id): id is string => Boolean(id)),
      ),
    [numbers.data],
  );
  const unlinkedClinics = (clinics.data ?? []).filter(
    (clinic) => !linkedClinicIds.has(clinic.id),
  );

  const resume = (row: ClinicNumber) => {
    if (!row.clinic) return;
    setLinking({ clinic: row.clinic, sessionId: row.id });
  };

  const rows = (numbers.data ?? []).filter((row) => Boolean(row.clinicId));
  const connected = rows.filter((row) => row.status === "CONNECTED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <Smartphone className="h-6 w-6 text-emerald-400" />
            Clinic WhatsApp numbers
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Each clinic links its own number. MenoAI answers that clinic&apos;s
            patients from it.{" "}
            {rows.length > 0 && `${connected} of ${rows.length} connected.`}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setPicking(true);
              setClinicId("");
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" /> Link a clinic number
          </button>
        )}
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shards.isLoading && (
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking gateways…
          </div>
        )}
        {shards.error && (
          <p className="text-sm text-red-400">
            {shards.error instanceof Error
              ? shards.error.message
              : "Could not read the gateways."}
          </p>
        )}
        {(shards.data ?? []).map((shard) => (
          <div
            key={shard.name}
            className="rounded-xl border border-gray-700 bg-gray-800 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-semibold text-white">
                <Server className="h-4 w-4 text-gray-400" /> {shard.name}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${shard.reachable ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}
              >
                {shard.reachable ? "Online" : "Unreachable"}
              </span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-700">
              <div
                className="h-full bg-emerald-500"
                style={{
                  width: `${Math.min(100, (shard.sessions / shard.capacity) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-2 text-xs text-gray-400">
              {shard.sessions} / {shard.capacity} numbers
              {shard.live &&
                ` · ${shard.live.ready} ready${shard.live.rssMb ? ` · ${Math.round(shard.live.rssMb)} MB` : ""}`}
            </p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-700 bg-gray-800">
        {numbers.isLoading ? (
          <div className="flex items-center gap-2 p-6 text-sm text-gray-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading numbers…
          </div>
        ) : numbers.error ? (
          <p className="flex items-center gap-2 p-6 text-sm text-red-400">
            <AlertTriangle className="h-4 w-4" />
            {numbers.error instanceof Error
              ? numbers.error.message
              : "Could not load numbers."}
          </p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sm text-gray-400">
            No clinic numbers yet. Link one to get started.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-900/50 text-xs uppercase text-gray-400">
              <tr>
                <th className="px-4 py-3">Clinic</th>
                <th className="px-4 py-3">Number</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last connected</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 text-white">
                    {row.clinic?.name ?? row.label ?? "Unassigned"}
                  </td>
                  <td className="px-4 py-3 text-gray-300">
                    {row.phoneNumber ? `+${row.phoneNumber}` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <ClinicNumberBadge status={row.status} />
                  </td>
                  <td className="px-4 py-3 text-gray-400">
                    {formatDate(row.lastConnectedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage && row.clinic && row.status !== "CONNECTED" && (
                      <button
                        type="button"
                        onClick={() => resume(row)}
                        className="rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-600/30"
                      >
                        {row.status === "AWAITING_SCAN"
                          ? "Continue linking"
                          : "Link again"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {picking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-800 p-6">
            <h2 className="text-lg font-semibold text-white">
              Which clinic is this number for?
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Approved clinics without a number are listed. Approve new clinics
              on the Clinics page first.
            </p>
            {clinics.isLoading ? (
              <Loader2 className="mt-4 h-5 w-5 animate-spin text-gray-400" />
            ) : (
              <select
                value={clinicId}
                onChange={(event) => setClinicId(event.target.value)}
                className="mt-4 w-full rounded-lg border border-gray-600 bg-gray-900 px-3 py-2 text-sm text-white"
                aria-label="Clinic"
              >
                <option value="">Select a clinic…</option>
                {unlinkedClinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.branchName
                      ? `${clinic.name} (${clinic.branchName})`
                      : clinic.name}
                  </option>
                ))}
              </select>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPicking(false)}
                className="rounded-lg px-4 py-2 text-sm text-gray-300 hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!clinicId}
                onClick={() => {
                  const clinic = clinicsById.get(clinicId);
                  if (!clinic) return;
                  setPicking(false);
                  setLinking({ clinic, sessionId: null });
                }}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {linking && (
        <AdminClinicWhatsappModal
          clinic={linking.clinic}
          sessionId={linking.sessionId}
          onClose={() => setLinking(null)}
        />
      )}
    </div>
  );
}
