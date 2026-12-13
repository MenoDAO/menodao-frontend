"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MessageCircle, Smartphone, X } from "lucide-react";
import { adminApi } from "@/lib/admin-api";
import { useAdminStore } from "@/lib/admin-store";
import { ClinicWhatsappLinker } from "./ClinicWhatsappLinker";
import { adminLinkerApi } from "./linker-apis";

export const CLINIC_NUMBER_STATUS: Record<
  string,
  { label: string; className: string }
> = {
  CONNECTED: {
    label: "Connected",
    className: "bg-emerald-500/15 text-emerald-400",
  },
  AWAITING_SCAN: {
    label: "Waiting for scan",
    className: "bg-amber-500/15 text-amber-400",
  },
  INITIALIZING: {
    label: "Starting",
    className: "bg-sky-500/15 text-sky-400",
  },
  DISCONNECTED: {
    label: "Disconnected",
    className: "bg-red-500/15 text-red-400",
  },
  RESTRICTED: {
    label: "Needs attention",
    className: "bg-red-500/15 text-red-400",
  },
  FAILED: { label: "Failed", className: "bg-red-500/15 text-red-400" },
  UNKNOWN: { label: "Unknown", className: "bg-gray-500/15 text-gray-400" },
};

export function ClinicNumberBadge({ status }: { status: string }) {
  const style = CLINIC_NUMBER_STATUS[status] ?? CLINIC_NUMBER_STATUS.UNKNOWN;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${style.className}`}
    >
      {style.label}
    </span>
  );
}

/** Modal that links (or relinks) one clinic's WhatsApp number. */
export function AdminClinicWhatsappModal({
  clinic,
  sessionId,
  intro,
  onClose,
}: {
  clinic: { id: string; name: string; whatsappNumber?: string | null };
  sessionId?: string | null;
  intro?: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const close = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "openwa"] });
    onClose();
  };
  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-700 bg-gray-800 p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <MessageCircle className="h-5 w-5 text-emerald-400" />
              Link WhatsApp
            </h2>
            <p className="text-sm text-gray-400">{clinic.name}</p>
          </div>
          <button
            type="button"
            onClick={close}
            className="p-1 text-gray-400 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {intro && <p className="mb-4 text-sm text-gray-300">{intro}</p>}
        <ClinicWhatsappLinker
          api={adminLinkerApi(clinic.id)}
          sessionId={sessionId ?? null}
          defaultPhone={clinic.whatsappNumber ?? ""}
          tone="dark"
          onConnected={() =>
            void queryClient.invalidateQueries({
              queryKey: ["admin", "openwa"],
            })
          }
        />
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={close}
            className="rounded-lg px-4 py-2 text-sm text-gray-300 hover:bg-gray-700"
          >
            {intro ? "Do this later" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Clinic detail section: current number and a link/relink action. */
export function ClinicWhatsappSection({
  clinic,
}: {
  clinic: {
    id: string;
    name: string;
    status: string;
    whatsappNumber?: string | null;
  };
}) {
  const { admin } = useAdminStore();
  const canManage = admin?.role === "SUPER_ADMIN";
  const [open, setOpen] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "openwa", "clinic", clinic.id],
    queryFn: () => adminApi.clinicNumberForClinic(clinic.id),
  });
  const session = data?.session ?? null;

  return (
    <div className="rounded-xl border border-gray-700 bg-gray-900/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-400">
          <Smartphone className="h-4 w-4" /> MenoAI WhatsApp
        </h3>
        {session && <ClinicNumberBadge status={session.status} />}
      </div>
      {isLoading ? (
        <Loader2 className="mt-3 h-4 w-4 animate-spin text-gray-400" />
      ) : error ? (
        <p className="mt-2 text-sm text-red-400">
          {error instanceof Error ? error.message : "Could not load status."}
        </p>
      ) : (
        <p className="mt-2 text-sm text-gray-300">
          {session?.phoneNumber
            ? `Answering on +${session.phoneNumber}`
            : session
              ? "Linking started but no phone is connected yet."
              : "No WhatsApp number linked yet."}
        </p>
      )}
      {clinic.status !== "APPROVED" ? (
        <p className="mt-2 text-xs text-gray-500">
          Approve the clinic before linking its number.
        </p>
      ) : session?.status === "CONNECTED" ? (
        <p className="mt-2 text-xs text-gray-500">
          To move MenoAI to a different phone, log this device out on the
          current phone (WhatsApp → Linked devices). It will show as
          disconnected and can then be linked again.
        </p>
      ) : (
        canManage &&
        !isLoading && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-600/20 px-3 py-2 text-sm font-semibold text-emerald-400 hover:bg-emerald-600/30"
          >
            <MessageCircle className="h-4 w-4" />
            {session ? "Continue linking" : "Link WhatsApp"}
          </button>
        )
      )}
      {open && (
        <AdminClinicWhatsappModal
          clinic={clinic}
          sessionId={session?.id ?? null}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
