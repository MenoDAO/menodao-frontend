import { adminApi } from "@/lib/admin-api";
import { staffApi } from "@/lib/staff-api";
import type { ClinicWhatsappLinkerApi } from "./ClinicWhatsappLinker";

/** Admin dashboard: links the number for any clinic. */
export function adminLinkerApi(clinicId: string): ClinicWhatsappLinkerApi {
  return {
    start: () => adminApi.linkClinicNumber({ clinicId }),
    status: (id) => adminApi.getClinicNumber(id),
    qr: (id) => adminApi.clinicNumberQr(id),
    pairingCode: (id, phone) => adminApi.clinicNumberPairingCode(id, phone),
  };
}

/** Staff dashboard: a clinic admin links their own clinic's number. */
export function staffLinkerApi(): ClinicWhatsappLinkerApi {
  return {
    start: async () => (await staffApi.linkClinicWhatsapp()).session,
    status: async () => {
      const { session } = await staffApi.getClinicWhatsapp();
      return {
        status: session?.status ?? "UNKNOWN",
        phoneNumber: session?.phoneNumber ?? null,
      };
    },
    qr: (id) => staffApi.clinicWhatsappQr(id),
    pairingCode: (id, phone) => staffApi.clinicWhatsappPairingCode(id, phone),
  };
}
