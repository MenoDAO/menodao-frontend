"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MessageCircle } from "lucide-react";
import { staffApi } from "@/lib/staff-api";
import { useStaffStore } from "@/lib/staff-store";
import { ClinicWhatsappLinker } from "@/components/whatsapp/ClinicWhatsappLinker";
import { staffLinkerApi } from "@/components/whatsapp/linker-apis";

const STATUS_TEXT: Record<string, string> = {
  CONNECTED: "Connected",
  AWAITING_SCAN: "Waiting for the phone",
  INITIALIZING: "Starting",
  DISCONNECTED: "Disconnected",
  RESTRICTED: "Needs attention on the phone",
  FAILED: "Failed",
};

/** A clinic links the WhatsApp number MenoAI answers its patients from. */
export default function StaffWhatsappPage() {
  const staff = useStaffStore((state) => state.staff);
  const isClinicAdmin = staff?.role === "ADMIN";
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["staff", "whatsapp"],
    queryFn: () => staffApi.getClinicWhatsapp(),
  });
  const session = data?.session ?? null;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
          <MessageCircle className="h-6 w-6 text-emerald-500" />
          WhatsApp
        </h1>
        <p className="mt-1 text-gray-600 dark:text-gray-400">
          The clinic number your patients message. MenoAI answers them from it
          in your clinic&apos;s name.
        </p>
      </div>

      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      ) : error ? (
        <p className="text-sm text-red-500">
          {error instanceof Error ? error.message : "Could not load WhatsApp."}
        </p>
      ) : (
        <>
          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <p className="text-sm text-gray-600 dark:text-gray-400">Status</p>
            <p className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">
              {session
                ? (STATUS_TEXT[session.status] ?? session.status)
                : "No number linked yet"}
            </p>
            {session?.phoneNumber && (
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                +{session.phoneNumber}
              </p>
            )}
            {session?.status === "CONNECTED" && (
              <p className="mt-3 text-xs text-gray-500">
                To move MenoAI to a different phone, log this device out on the
                current phone (WhatsApp → Linked devices), then link again here.
              </p>
            )}
          </section>

          {session?.status !== "CONNECTED" &&
            (isClinicAdmin ? (
              <ClinicWhatsappLinker
                api={staffLinkerApi()}
                sessionId={session?.id ?? null}
                defaultPhone={staff?.clinic?.whatsappNumber ?? ""}
                tone="auto"
                onConnected={() =>
                  void queryClient.invalidateQueries({
                    queryKey: ["staff", "whatsapp"],
                  })
                }
              />
            ) : (
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Ask your clinic admin to link the clinic&apos;s WhatsApp number.
              </p>
            ))}
        </>
      )}
    </div>
  );
}
