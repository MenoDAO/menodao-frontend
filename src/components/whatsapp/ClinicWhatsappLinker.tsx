"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
} from "lucide-react";

/**
 * Links a WhatsApp number to its MenoAI session.
 *
 * The same panel serves the admin dashboard and a clinic admin in the staff
 * dashboard; only the API calls differ. Status is polled while linking, the
 * QR code is refreshed because WhatsApp rotates it, and live status is
 * checked less often once the phone is connected.
 */
export interface ClinicWhatsappLinkerApi {
  /** Starts (or restarts) linking and returns the session id. */
  start: () => Promise<{ id: string; status: string }>;
  status: (
    id: string,
  ) => Promise<{ status: string; phoneNumber: string | null }>;
  qr: (id: string) => Promise<{ qr: string | null }>;
  pairingCode: (
    id: string,
    phoneNumber?: string,
  ) => Promise<{ pairingCode: string }>;
}

type Tone = "dark" | "auto";

const TONES: Record<
  Tone,
  {
    panel: string;
    text: string;
    muted: string;
    input: string;
    tabOn: string;
    tabOff: string;
  }
> = {
  dark: {
    panel: "border-gray-700 bg-gray-900/60",
    text: "text-white",
    muted: "text-gray-400",
    input: "border-gray-600 bg-gray-800 text-white placeholder-gray-500",
    tabOn: "bg-emerald-600 text-white",
    tabOff: "bg-gray-800 text-gray-300 hover:bg-gray-700",
  },
  auto: {
    panel:
      "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/60",
    text: "text-gray-900 dark:text-white",
    muted: "text-gray-600 dark:text-gray-400",
    input:
      "border-gray-300 bg-white text-gray-900 placeholder-gray-400 dark:border-gray-600 dark:bg-gray-800 dark:text-white",
    tabOn: "bg-emerald-600 text-white",
    tabOff:
      "bg-white text-gray-700 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700",
  },
};

const LINKING = new Set(["AWAITING_SCAN", "INITIALIZING", "UNKNOWN"]);
const BROKEN = new Set(["DISCONNECTED", "FAILED", "RESTRICTED"]);

export function formatPairingCode(code: string): string {
  const clean = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function ClinicWhatsappLinker({
  api,
  sessionId: initialId = null,
  defaultPhone = "",
  tone = "dark",
  autoStart = false,
  onConnected,
}: {
  api: ClinicWhatsappLinkerApi;
  /** An existing session to resume instead of starting a new one. */
  sessionId?: string | null;
  defaultPhone?: string;
  tone?: Tone;
  autoStart?: boolean;
  onConnected?: (phoneNumber: string | null) => void;
}) {
  const t = TONES[tone];
  const [sessionId, setSessionId] = useState<string | null>(initialId);
  const [method, setMethod] = useState<"qr" | "code">("qr");
  const [phone, setPhone] = useState(defaultPhone);
  const [code, setCode] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const start = useMutation({
    mutationFn: () => api.start(),
    onSuccess: (session) => {
      setSessionId(session.id);
      setCode(null);
      void queryClient.invalidateQueries({
        queryKey: ["clinic-whatsapp-linker"],
      });
    },
  });

  useEffect(() => {
    if (autoStart && !initialId && !start.isPending && !start.data) {
      start.mutate();
    }
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const status = useQuery({
    queryKey: ["clinic-whatsapp-linker", "status", sessionId],
    queryFn: () => api.status(sessionId as string),
    enabled: Boolean(sessionId),
    refetchInterval: (query) =>
      query.state.data?.status === "CONNECTED" ? 15000 : 3000,
  });
  const current = status.data?.status ?? start.data?.status ?? "INITIALIZING";
  const connected = current === "CONNECTED" && !status.isError;
  const linking = Boolean(sessionId) && LINKING.has(current);

  const qr = useQuery({
    queryKey: ["clinic-whatsapp-linker", "qr", sessionId],
    queryFn: () => api.qr(sessionId as string),
    enabled: Boolean(sessionId) && linking && method === "qr",
    // WhatsApp rotates the QR code roughly every 20 seconds.
    refetchInterval: 10000,
  });

  const pairing = useMutation({
    mutationFn: () =>
      api.pairingCode(sessionId as string, phone.trim() || undefined),
    onSuccess: (result) => setCode(formatPairingCode(result.pairingCode)),
  });

  const [announced, setAnnounced] = useState(false);
  useEffect(() => {
    if (connected && !announced) {
      setAnnounced(true);
      onConnected?.(status.data?.phoneNumber ?? null);
    }
  }, [connected, announced, onConnected, status.data?.phoneNumber]);

  if (!sessionId) {
    return (
      <div className={`rounded-xl border p-5 ${t.panel}`}>
        <p className={`text-sm ${t.muted}`}>
          Link the WhatsApp number your patients message. MenoAI will answer
          from it. Keep the phone nearby: you will scan a QR code or type
          a pairing code in WhatsApp under{" "}
          <strong className={t.text}>Settings → Linked devices</strong>.
        </p>
        {start.error && (
          <p className="mt-3 flex items-start gap-2 text-sm text-red-500">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {errorText(start.error)}
          </p>
        )}
        <button
          type="button"
          onClick={() => start.mutate()}
          disabled={start.isPending}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {start.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Smartphone className="h-4 w-4" />
          )}
          Start linking
        </button>
      </div>
    );
  }

  if (status.isError) {
    return (
      <div className={`rounded-xl border p-5 ${t.panel}`}>
        <p className="text-sm text-red-400">{errorText(status.error)}</p>
        <button
          type="button"
          className="mt-3 text-sm font-medium text-emerald-500"
          onClick={() => void status.refetch()}
        >
          Check connection again
        </button>
      </div>
    );
  }

  if (connected) {
    return (
      <div className={`rounded-xl border p-5 ${t.panel}`}>
        <p className="flex items-center gap-2 font-semibold text-emerald-500">
          <CheckCircle2 className="h-5 w-5" /> WhatsApp is connected
        </p>
        <p className={`mt-2 text-sm ${t.muted}`}>
          {status.data?.phoneNumber
            ? `WhatsApp linked to +${status.data.phoneNumber}.`
            : "WhatsApp confirmed the link."}
        </p>
      </div>
    );
  }

  if (BROKEN.has(current)) {
    return (
      <div className={`rounded-xl border p-5 ${t.panel}`}>
        <p className="flex items-center gap-2 font-semibold text-amber-500">
          <AlertTriangle className="h-5 w-5" />
          {current === "RESTRICTED"
            ? "WhatsApp needs attention on the phone"
            : "This number is not connected"}
        </p>
        <p className={`mt-2 text-sm ${t.muted}`}>
          Start linking again to get a fresh QR code or pairing code.
        </p>
        <button
          type="button"
          onClick={() => start.mutate()}
          disabled={start.isPending}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {start.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Link again
        </button>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border p-5 ${t.panel}`}>
      <div className="flex gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={method === "qr"}
          onClick={() => setMethod("qr")}
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${method === "qr" ? t.tabOn : t.tabOff}`}
        >
          <QrCode className="h-4 w-4" /> Scan QR code
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={method === "code"}
          onClick={() => setMethod("code")}
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${method === "code" ? t.tabOn : t.tabOff}`}
        >
          <KeyRound className="h-4 w-4" /> Use a pairing code
        </button>
      </div>

      {method === "qr" ? (
        <div className="mt-4">
          <ol className={`list-decimal space-y-1 pl-5 text-sm ${t.muted}`}>
            <li>Open WhatsApp on the phone.</li>
            <li>
              Go to{" "}
              <strong className={t.text}>Settings → Linked devices</strong> and
              tap <strong className={t.text}>Link a device</strong>.
            </li>
            <li>Point the phone at this code.</li>
          </ol>
          <div className="mt-4 flex justify-center">
            {qr.data?.qr ? (
              // The gateway returns a PNG data URL.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr.data.qr}
                alt="WhatsApp linking QR code"
                className="h-64 w-64 rounded-lg bg-white p-2"
              />
            ) : (
              <div
                className={`flex h-64 w-64 flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm ${t.muted}`}
              >
                <Loader2 className="h-6 w-6 animate-spin" />
                Preparing QR code…
              </div>
            )}
          </div>
          {qr.error && (
            <p className="mt-3 text-center text-sm text-red-500">
              {errorText(qr.error)}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <label className={`block text-sm font-medium ${t.text}`}>
            Clinic WhatsApp number
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="e.g. 254712345678"
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm ${t.input}`}
            />
          </label>
          <button
            type="button"
            onClick={() => pairing.mutate()}
            disabled={pairing.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {pairing.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            {code ? "Get a new code" : "Get pairing code"}
          </button>
          {pairing.error && (
            <p className="text-sm text-red-500">{errorText(pairing.error)}</p>
          )}
          {code && (
            <div>
              <p
                className={`font-mono text-3xl font-bold tracking-widest ${t.text}`}
                data-testid="pairing-code"
              >
                {code}
              </p>
              <ol
                className={`mt-2 list-decimal space-y-1 pl-5 text-sm ${t.muted}`}
              >
                <li>
                  On the clinic phone open{" "}
                  <strong className={t.text}>Settings → Linked devices</strong>{" "}
                  → <strong className={t.text}>Link a device</strong>.
                </li>
                <li>
                  Tap{" "}
                  <strong className={t.text}>
                    Link with phone number instead
                  </strong>{" "}
                  and type this code.
                </li>
              </ol>
            </div>
          )}
        </div>
      )}

      <p className={`mt-4 flex items-center gap-2 text-xs ${t.muted}`}>
        <Loader2 className="h-3 w-3 animate-spin" />
        Waiting for the phone… this page updates by itself.
      </p>
    </div>
  );
}
