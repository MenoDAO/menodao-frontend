import { getApiUrl } from "./api";
import { parseApiError } from "./parse-api-error";
import { currentAppPath, withCallbackUrl } from "./redirect";
import type { ActivityItem } from "./activity";

const API_BASE_URL = getApiUrl();

export type MailFolder = "INBOX" | "SENT" | "SPAM";
export interface AdminMailbox {
  id: string;
  label: string;
  type: string;
  canSend: boolean;
  aliases: { id: string; address: string; isDefault: boolean }[];
}
export interface AdminMailItem {
  id: string;
  sender: string;
  subject: string;
  recipients: string[];
  receivedAt: string;
  direction: "INBOUND" | "OUTBOUND";
  folder: MailFolder;
  deliveryAliases: string[];
  unread?: boolean;
  verdict: string;
  outbox?: { state: string; deliveryOutcome?: string | null }[];
}
export interface AdminMailDetail extends AdminMailItem {
  text: string;
  replyTo: string | null;
  thread: AdminMailItem[];
  attachments: { id: string; name: string; bytes: number; mediaType: string; scan: string }[];
}
export interface MailboxSetup {
  label: string;
  type: string;
  active: boolean;
  alias?: { address: string; active: boolean; isDefault: boolean };
  membership?: { adminId: string; canRead: boolean; canSend: boolean };
  destination?: { address: string; enabled: boolean; verified: boolean };
}
export interface ManagedMailbox {
  id: string;
  label: string;
  type: string;
  active: boolean;
  aliases: { id: string; address: string; active: boolean; isDefault: boolean }[];
  memberships: { adminId: string; canRead: boolean; canSend: boolean }[];
  destination: { address: string; enabled: boolean; verifiedAt: string | null } | null;
}

class AdminApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private getToken(): string | null {
    if (typeof window === "undefined") return null;

    const stored = localStorage.getItem("admin-auth-storage");
    if (!stored) return null;

    try {
      const parsed = JSON.parse(stored);
      return parsed.state?.token || null;
    } catch {
      return null;
    }
  }

  grantAccess() {
    return this.request<{allowed:boolean;manageSettings:boolean; preparer:boolean;editor:boolean;sender:boolean;agent:boolean;sendEnabled:boolean; founder:boolean; reviewer:boolean; configured:boolean; ai:boolean; backup?:{connected:boolean;syncedAt?:string;pending:boolean;retrying:boolean}}>("/admin/grants/access", {cache:"no-store"});
  }

  grants<T>(op:string, input:Record<string,unknown>={}) {
    return this.request<T>("/admin/grants", {method:"POST",cache:"no-store",body:JSON.stringify({...input,op})});
  }

  listMailboxes() {
    return this.request<AdminMailbox[]>("/admin/mail/mailboxes", { cache: "no-store" });
  }

  mailMessages(mailbox: string, folder: MailFolder, search: string, cursor?: string) {
    const params = new URLSearchParams({ folder });
    if (cursor) params.set("cursor", cursor);
    if (search) {
      return this.request<{ items: AdminMailItem[]; cursor: string | null }>(
        `/admin/mail/${encodeURIComponent(mailbox)}/search`,
        { method: "POST", body: JSON.stringify({ folder, cursor, search }), cache: "no-store" },
      );
    }
    return this.request<{ items: AdminMailItem[]; cursor: string | null }>(
      `/admin/mail/${encodeURIComponent(mailbox)}/messages?${params}`, { cache: "no-store" },
    );
  }

  mailMessage(mailbox: string, id: string) {
    return this.request<AdminMailDetail>(this.mailMessagePath(mailbox, id), { cache: "no-store" });
  }

  markMailRead(mailbox: string, id: string) {
    return this.request(`${this.mailMessagePath(mailbox, id)}/read`, { method: "POST" });
  }

  releaseMail(mailbox: string, id: string) {
    return this.request(`${this.mailMessagePath(mailbox, id)}/release`, { method: "POST" });
  }

  sendMail(mailbox: string, body: FormData) {
    return this.request<{ messageId: string; state: string }>(
      `/admin/mail/${encodeURIComponent(mailbox)}/send`, { method: "POST", body },
    );
  }

  manageMailboxes() {
    return this.request<{ mailboxes: ManagedMailbox[]; admins: { id: string; username: string }[] }>(
      "/admin/mail/manage", { cache: "no-store" },
    );
  }

  saveMailbox(id: string | undefined, input: MailboxSetup) {
    return this.request<ManagedMailbox>(`/admin/mail/manage${id ? "/" + encodeURIComponent(id) : ""}`, {
      method: id ? "PATCH" : "POST", body: JSON.stringify(input),
    });
  }

  async downloadMailAttachment(mailbox: string, messageId: string, attachmentId: string) {
    const token = this.getToken();
    const response = await fetch(
      `${this.baseUrl}${this.mailMessagePath(mailbox, messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
      { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" },
    );
    if (!response.ok) throw new Error("This attachment is unavailable.");
    return response.blob();
  }

  private mailMessagePath(mailbox: string, id: string) {
    return `/admin/mail/${encodeURIComponent(mailbox)}/messages/${encodeURIComponent(id)}`;
  }

  setToken(token: string | null) {
    // This method is kept for backward compatibility but token is now read dynamically
    if (typeof window !== "undefined" && token) {
      const stored = localStorage.getItem("admin-auth-storage");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          parsed.state.token = token;
          localStorage.setItem("admin-auth-storage", JSON.stringify(parsed));
        } catch {
          // Ignore
        }
      }
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const headers: HeadersInit = {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    };

    // Always read fresh token from store
    const token = this.getToken();

    const isMail = endpoint.startsWith("/admin/mail") || endpoint.startsWith("/admin/grants");

    // Log authentication state before request
    if (!isMail) console.log(`[AdminAPI] Request to ${endpoint}`, {
      hasToken: !!token,
      method: options.method || "GET",
      timestamp: new Date().toISOString(),
    });

    if (token) {
      (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers,
      });
    } catch (fetchError) {
      if (!isMail) console.error(`[AdminAPI] Network error on ${endpoint}:`, fetchError);
      throw new Error("Network error. Please check your connection.");
    }

    // Log response status
    if (!isMail) console.log(`[AdminAPI] Response from ${endpoint}`, {
      status: response.status,
      ok: response.ok,
      timestamp: new Date().toISOString(),
    });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      let errorCode: string | undefined;
      try {
        const errorData = await response.json();
        const parsed = parseApiError(errorData, response.status, errorMessage);
        errorMessage = parsed.message;
        errorCode = parsed.code;
      } catch {
        errorMessage = "Request failed";
      }

      // Log error details for debugging
      if (!isMail) console.error(`[AdminAPI] Error on ${endpoint}:`, {
        status: response.status,
        message: errorMessage,
        endpoint,
        hasToken: !!token,
        timestamp: new Date().toISOString(),
      });

      // Handle 401 Unauthorized — clear auth and redirect to login
      if (response.status === 401 && typeof window !== "undefined") {
        console.warn(
          "[AdminAPI] 401 Unauthorized — clearing auth and redirecting to login",
        );
        localStorage.removeItem("admin-auth-storage");
        if (
          window.location.pathname.startsWith("/admin") &&
          window.location.pathname !== "/admin/login"
        ) {
          window.location.href = withCallbackUrl(
            "/admin/login",
            currentAppPath(),
          );
        }
      }

      const err = new Error(errorMessage) as Error & { code?: string };
      err.code = errorCode;
      throw err;
    }

    // Parse and return successful response
    try {
      const data = await response.json();
      console.log(`[AdminAPI] Success on ${endpoint}`, {
        hasData: !!data,
        timestamp: new Date().toISOString(),
      });
      return data;
    } catch (parseError) {
      console.error(
        `[AdminAPI] Failed to parse response from ${endpoint}:`,
        parseError,
      );
      throw new Error("Failed to parse server response");
    }
  }

  // Auth
  requestGrantCode(phone:string,captchaToken?:string,channel:"email"|"sms"="sms"){
    return this.request<{challenge:string}>("/admin/grant-login/request",{method:"POST",body:JSON.stringify({phone,captchaToken,channel})})
  }

  verifyGrantCode(challenge:string,code:string,captchaToken?:string){
    return this.request<{accessToken:string;admin:{id:string;username:string;role:string;grantOnly:true}}>("/admin/grant-login/verify",{method:"POST",body:JSON.stringify({challenge,code,captchaToken})})
  }

  async login(username: string, password: string, captchaToken?: string) {
    return this.request<{
      accessToken: string;
      admin: { id: string; username: string; role: string };
    }>("/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password, captchaToken }),
    });
  }

  // Admin account management (super admins only)

  async listAdminUsers() {
    return this.request<AdminUserRecord[]>("/admin/admins");
  }

  async createAdminUser(body: {
    username: string;
    role: AdminRole;
    phoneNumber?: string;
  }) {
    return this.request<AdminInviteResult>("/admin/admins", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async updateAdminUser(
    id: string,
    body: { role?: AdminRole; isActive?: boolean; phoneNumber?: string | null },
  ) {
    return this.request<AdminUserRecord>(`/admin/admins/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  }

  async resetAdminPassword(id: string) {
    return this.request<AdminInviteResult>(`/admin/admins/${id}/reset-password`, {
      method: "POST",
    });
  }

  /** Public (no auth required): sets the password from an invite token. */
  async acceptAdminInvite(token: string, password: string) {
    return this.request<{ message: string }>("/admin/invite/accept", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  }

  async webauthnLoginOptions(username?: string) {
    return this.request<import("@simplewebauthn/browser").PublicKeyCredentialRequestOptionsJSON>(
      "/admin/webauthn/login/options",
      { method: "POST", body: JSON.stringify({ username: username || undefined }) },
    );
  }

  verifyFounderPasskey(credential: import("@simplewebauthn/browser").AuthenticationResponseJSON) {
    return this.request<{
      accessToken: string;
      admin: { id: string; username: string; role: string; grantOnly: true };
    }>("/admin/grant-login/passkey", {
      method: "POST",
      body: JSON.stringify({ credential }),
    });
  }

  async webauthnLoginVerify(
    credential: import("@simplewebauthn/browser").AuthenticationResponseJSON,
  ) {
    return this.request<{
      accessToken: string;
      admin: { id: string; username: string; role: string };
    }>("/admin/webauthn/login/verify", {
      method: "POST",
      body: JSON.stringify({ credential }),
    });
  }

  async webauthnRegisterOptions() {
    return this.request<import("@simplewebauthn/browser").PublicKeyCredentialCreationOptionsJSON>(
      "/admin/webauthn/register/options",
      { method: "POST", body: JSON.stringify({}) },
    );
  }

  async webauthnRegisterVerify(
    credential: import("@simplewebauthn/browser").RegistrationResponseJSON,
    label?: string,
  ) {
    return this.request("/admin/webauthn/register/verify", {
      method: "POST",
      body: JSON.stringify({ credential, label }),
    });
  }

  async listPasskeys() {
    return this.request<import("@/lib/passkeys").PasskeyDevice[]>(
      "/admin/webauthn/credentials",
    );
  }

  async deletePasskey(id: string) {
    return this.request(`/admin/webauthn/credentials/${id}/delete`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  async getProfile() {
    return this.request<{
      id: string;
      username: string;
      role: string;
      lastLogin: string | null;
      createdAt: string;
    }>("/admin/profile");
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.request<{ message: string }>("/admin/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async getFounderPhoto() {
    return this.request<FounderPhotoMeta>("/admin/foundation/founder-photo");
  }

  async uploadFounderPhoto(file: File) {
    const form = new FormData();
    form.append("photo", file);
    return this.requestForm<FounderPhotoMeta>(
      "/admin/foundation/founder-photo",
      { method: "POST", body: form },
    );
  }

  async removeFounderPhoto() {
    return this.request<FounderPhotoMeta>("/admin/foundation/founder-photo", {
      method: "DELETE",
    });
  }

  async listFoundationInquiries(params: {
    kind?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const searchParams = new URLSearchParams();
    if (params.kind) searchParams.set("kind", params.kind);
    if (params.page) searchParams.set("page", String(params.page));
    if (params.limit) searchParams.set("limit", String(params.limit));
    const query = searchParams.toString();
    return this.request<FoundationInquiryList>(
      `/admin/foundation/inquiries${query ? `?${query}` : ""}`,
    );
  }

  async getFoundationInquiry(id: string) {
    return this.request<FoundationInquiryDetail>(
      `/admin/foundation/inquiries/${id}`,
    );
  }

  async getFoundationNetwork() {
    return this.request<FoundationNetwork>("/admin/foundation/network");
  }

  async updateFoundationSettings(body: {
    whatsappNumber?: string | null;
    anchorClinicId?: string | null;
    clinicalClassification?: string | null;
    impact?: FoundationImpactOverride;
    clinics?: FoundationClinicOverride[];
    hero?: FoundationHeroContent;
    founderVideo?: FoundationFounderVideo;
    mediaItems?: FoundationMediaItem[];
    copy?: FoundationCopyOverrides;
  }) {
    return this.request<FoundationNetwork>("/admin/foundation/settings", {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  }

  async uploadFoundationClinicLogo(id: string, file: File) {
    const form = new FormData();
    form.append("logo", file);
    return this.requestForm<FoundationNetwork>(
      `/admin/foundation/clinics/${id}/logo`,
      { method: "POST", body: form },
    );
  }

  async removeFoundationClinicLogo(id: string) {
    return this.request<FoundationNetwork>(
      `/admin/foundation/clinics/${id}/logo`,
      { method: "DELETE" },
    );
  }

  private async requestForm<T>(
    endpoint: string,
    options: RequestInit,
  ): Promise<T> {
    const headers: HeadersInit = { ...options.headers };
    const token = this.getToken();
    if (token) {
      (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorData = await response.json();
        errorMessage = parseApiError(errorData, response.status, errorMessage)
          .message;
      } catch {
        errorMessage = "Request failed";
      }
      throw new Error(errorMessage);
    }

    return response.json() as Promise<T>;
  }

  // Stats
  async getOverviewStats() {
    return this.request<OverviewStats>("/admin/stats/overview");
  }

  async getUserStats() {
    return this.request<UserStats>("/admin/stats/users");
  }

  async getPaymentStats() {
    return this.request<PaymentStats>("/admin/stats/payments");
  }

  async getTechnicalStats() {
    return this.request<TechnicalStats>("/admin/stats/technical");
  }

  async getRecentSignups(limit = 10) {
    return this.request<RecentSignup[]>(
      `/admin/stats/recent-signups?limit=${limit}`,
    );
  }

  async getRecentPayments(limit = 10) {
    return this.request<RecentPayment[]>(
      `/admin/stats/recent-payments?limit=${limit}`,
    );
  }

  // Users
  async listUsers(params: {
    page?: number;
    limit?: number;
    search?: string;
    tier?: string;
  }) {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set("page", String(params.page));
    if (params.limit) searchParams.set("limit", String(params.limit));
    if (params.search) searchParams.set("search", params.search);
    if (params.tier) searchParams.set("tier", params.tier);

    return this.request<PaginatedResponse<AdminUser>>(
      `/admin/users?${searchParams}`,
    );
  }

  async getUserDetail(id: string) {
    return this.request<AdminUserDetail>(`/admin/users/${id}`);
  }

  async deleteSubscription(memberId: string) {
    return this.request<{ success: boolean; message: string }>(
      `/admin/users/${memberId}/subscription`,
      { method: "DELETE" },
    );
  }

  // Clinics
  async listClinics(status?: string) {
    const params = status ? `?status=${status}` : "";
    return this.request<AdminClinic[]>(`/admin/clinics${params}`);
  }

  async getClinicDetail(id: string) {
    return this.request<AdminClinic>(`/admin/clinics/${id}`);
  }

  async approveClinic(id: string) {
    return this.request<{ success: boolean; message: string }>(
      `/admin/clinics/${id}/approve`,
      { method: "POST" },
    );
  }

  async suspendClinic(id: string) {
    return this.request<{ success: boolean; message: string }>(
      `/admin/clinics/${id}/suspend`,
      { method: "POST" },
    );
  }

  async rejectClinic(id: string, reason: string) {
    return this.request<{ success: boolean; message: string }>(
      `/admin/clinics/${id}/reject`,
      { method: "POST", body: JSON.stringify({ reason }) },
    );
  }

  async updateClinic(id: string, data: Partial<AdminClinic>) {
    return this.request<AdminClinic>(`/admin/clinics/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  async createClinic(data: Record<string, unknown>) {
    return this.request<AdminClinic>(`/admin/clinics`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async getClinicBranches(id: string) {
    return this.request<AdminClinic[]>(`/admin/clinics/${id}/branches`);
  }

  // Booking configuration (doctors, availability, hours, durations, calendars)
  async listBookingProcedures() {
    return this.request<{ procedures: AdminBookingProcedure[] }>(
      "/admin/booking/procedures",
    );
  }

  async updateProcedureDuration(id: string, durationMinutes: number) {
    return this.request<{ procedure: AdminBookingProcedure }>(
      `/admin/booking/procedures/${id}/duration`,
      {
        method: "PATCH",
        body: JSON.stringify({ durationMinutes }),
      },
    );
  }

  async listDoctors(clinicId: string) {
    return this.request<{ doctors: AdminDoctor[] }>(
      `/admin/booking/clinics/${clinicId}/doctors`,
    );
  }

  async createDoctor(
    clinicId: string,
    data: Partial<AdminDoctor> & { name: string },
  ) {
    return this.request<{ doctor: AdminDoctor }>(
      `/admin/booking/clinics/${clinicId}/doctors`,
      { method: "POST", body: JSON.stringify(data) },
    );
  }

  async updateDoctor(id: string, data: Partial<AdminDoctor>) {
    return this.request<{ doctor: AdminDoctor }>(
      `/admin/booking/doctors/${id}`,
      { method: "PATCH", body: JSON.stringify(data) },
    );
  }

  async deleteDoctor(id: string) {
    return this.request<{ ok: boolean }>(`/admin/booking/doctors/${id}`, {
      method: "DELETE",
    });
  }

  async setDoctorAvailability(
    id: string,
    items: Array<{
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      isActive?: boolean;
    }>,
  ) {
    return this.request<{ availability: DoctorAvailability[] }>(
      `/admin/booking/doctors/${id}/availability`,
      { method: "PUT", body: JSON.stringify({ items }) },
    );
  }

  async listClinicHours(clinicId: string) {
    return this.request<{ hours: ClinicOperatingHour[] }>(
      `/admin/booking/clinics/${clinicId}/hours`,
    );
  }

  async setClinicHours(
    clinicId: string,
    items: Array<{
      dayOfWeek: number;
      openTime?: string | null;
      closeTime?: string | null;
      isClosed?: boolean;
    }>,
  ) {
    return this.request<{ hours: ClinicOperatingHour[] }>(
      `/admin/booking/clinics/${clinicId}/hours`,
      { method: "PUT", body: JSON.stringify({ items }) },
    );
  }

  async getCalendarProviders() {
    return this.request<{
      google: { configured: boolean; clientId: string | null };
      microsoft: { configured: boolean; clientId: string | null };
    }>("/admin/calendar/providers");
  }

  async startCalendarConnect(
    ownerType: "DOCTOR" | "CLINIC",
    ownerId: string,
    provider: "GOOGLE" | "MICROSOFT",
  ) {
    const params = new URLSearchParams({
      ownerType,
      ownerId,
      provider,
    });
    return this.request<{ url: string }>(
      `/admin/calendar/connect?${params.toString()}`,
    );
  }

  async disconnectCalendar(
    ownerType: "DOCTOR" | "CLINIC",
    ownerId: string,
    provider: "GOOGLE" | "MICROSOFT",
  ) {
    const params = new URLSearchParams({ provider });
    return this.request<{ ok: boolean }>(
      `/admin/calendar/${ownerType}/${ownerId}?${params.toString()}`,
      { method: "DELETE" },
    );
  }

  // Payments
  async listPayments(params: {
    page?: number;
    limit?: number;
    status?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }) {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set("page", String(params.page));
    if (params.limit) searchParams.set("limit", String(params.limit));
    if (params.status) searchParams.set("status", params.status);
    if (params.startDate) searchParams.set("startDate", params.startDate);
    if (params.endDate) searchParams.set("endDate", params.endDate);
    if (params.search) searchParams.set("search", params.search);

    return this.request<PaymentListResponse>(`/admin/payments?${searchParams}`);
  }

  async getPaymentSummary() {
    return this.request<PaymentSummary[]>("/admin/payments/summary");
  }

  async getFinancialSummary() {
    return this.request<FinancialSummary>("/admin/payments/financial-summary");
  }

  // Notifications (Legacy Alerts System)
  async sendAlert(title: string, body: string, data?: Record<string, string>) {
    return this.request<{ success: boolean; sentTo: number }>(
      "/admin/alerts/send",
      {
        method: "POST",
        body: JSON.stringify({ title, body, data }),
      },
    );
  }

  async getNotificationHistory(page = 1, limit = 20) {
    return this.request<PaginatedResponse<NotificationHistory>>(
      `/admin/alerts/history?page=${page}&limit=${limit}`,
    );
  }

  async getSMSStats() {
    return this.request<SMSStats>("/admin/notifications/sms-stats");
  }

  async getNotificationHistoryV2(params: {
    page?: number;
    pageSize?: number;
    type?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set("page", String(params.page));
    if (params.pageSize) searchParams.set("pageSize", String(params.pageSize));
    if (params.type) searchParams.set("type", params.type);
    if (params.status) searchParams.set("status", params.status);
    if (params.dateFrom) searchParams.set("dateFrom", params.dateFrom);
    if (params.dateTo) searchParams.set("dateTo", params.dateTo);

    return this.request<NotificationHistoryResponse>(
      `/admin/notifications/history?${searchParams}`,
    );
  }

  async previewRecipients(filters: RecipientFilters) {
    return this.request<{ count: number }>("/admin/notifications/preview", {
      method: "POST",
      body: JSON.stringify({ filters }),
    });
  }

  async sendNotification(request: SendNotificationRequest) {
    return this.request<SendNotificationResponse>("/admin/notifications/send", {
      method: "POST",
      body: JSON.stringify(request),
    });
  }

  // Site Visit Analytics
  async getSiteVisitMetrics(days = 30) {
    return this.request<SiteVisitMetrics>(
      `/admin/stats/site-visits?days=${days}`,
    );
  }

  // Payment Search and Management
  async searchPayments(params: {
    transactionId?: string;
    phoneNumber?: string;
    email?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const searchParams = new URLSearchParams();
    if (params.transactionId)
      searchParams.set("transactionId", params.transactionId);
    if (params.phoneNumber) searchParams.set("phoneNumber", params.phoneNumber);
    if (params.email) searchParams.set("email", params.email);
    if (params.status) searchParams.set("status", params.status);
    if (params.dateFrom) searchParams.set("dateFrom", params.dateFrom);
    if (params.dateTo) searchParams.set("dateTo", params.dateTo);

    return this.request<PaymentDetailResponse[]>(
      `/admin/payments/search?${searchParams}`,
    );
  }

  async getPaymentDetail(transactionId: string) {
    return this.request<PaymentDetailResponse>(
      `/admin/payments/${transactionId}`,
    );
  }

  // Member Search and Management
  async searchMembers(params: {
    phoneNumber?: string;
    email?: string;
    memberId?: string;
  }) {
    const searchParams = new URLSearchParams();
    if (params.phoneNumber) searchParams.set("phoneNumber", params.phoneNumber);
    if (params.email) searchParams.set("email", params.email);
    if (params.memberId) searchParams.set("memberId", params.memberId);

    return this.request<MemberDetailResponse[]>(
      `/admin/members/search?${searchParams}`,
    );
  }

  async getMemberDetail(memberId: string) {
    return this.request<MemberDetailResponse>(`/admin/members/${memberId}`);
  }

  // Admin Actions
  async suspendMember(targetId: string, reason: string) {
    return this.request<AdminActionResponse>("/admin/actions/suspend-member", {
      method: "POST",
      body: JSON.stringify({ targetId, reason }),
    });
  }

  async deactivateSubscription(targetId: string, reason: string) {
    return this.request<AdminActionResponse>(
      "/admin/actions/deactivate-subscription",
      {
        method: "POST",
        body: JSON.stringify({ targetId, reason }),
      },
    );
  }

  async verifyPaymentManually(targetId: string, reason: string) {
    return this.request<AdminActionResponse>("/admin/actions/verify-payment", {
      method: "POST",
      body: JSON.stringify({ targetId, reason }),
    });
  }

  // Payment Reconciliation
  async reconcilePayments(from: string, to: string) {
    return this.request<ReconciliationReport>(
      "/admin/reconciliation/payments",
      {
        method: "POST",
        body: JSON.stringify({ from, to }),
      },
    );
  }

  async syncPaymentStatus(paymentId: string) {
    return this.request<{ success: boolean; message: string }>(
      `/admin/reconciliation/sync/${paymentId}`,
      {
        method: "POST",
      },
    );
  }

  // SMS Metrics
  async getSmsMetrics(days = 30) {
    return this.request<SmsMetricsResponse>(
      `/admin/stats/sms-metrics?days=${days}`,
    );
  }

  // Voice Metrics
  async getVoiceMetrics(days = 30) {
    return this.request<VoiceMetricsResponse>(
      `/admin/stats/voice-metrics?days=${days}`,
    );
  }

  // Web3 / Filecoin / Hypercert impact stats
  async getWeb3Stats() {
    return this.request<Web3Stats>("/admin/stats/web3");
  }

  // Audit Logs
  async getAuditLogs(limit = 50) {
    return this.request<AuditLogEntry[]>(`/admin/audit-logs?limit=${limit}`);
  }

  async getMyActivity(limit = 20) {
    return this.request<{ items: ActivityItem[] }>(
      `/admin/audit-logs/me?limit=${limit}`,
    );
  }

  // Subscriptions list for renewal management
  async listSubscriptions(
    params: {
      sortBy?: "daysToExpiry" | "tier" | "startDate" | "renewalDate";
      order?: "asc" | "desc";
      tier?: string;
      status?: "active" | "inactive" | "all";
      limit?: number;
      offset?: number;
    } = {},
  ) {
    const searchParams = new URLSearchParams();
    if (params.sortBy) searchParams.set("sortBy", params.sortBy);
    if (params.order) searchParams.set("order", params.order);
    if (params.tier) searchParams.set("tier", params.tier);
    if (params.status) searchParams.set("status", params.status);
    if (params.limit) searchParams.set("limit", String(params.limit));
    if (params.offset) searchParams.set("offset", String(params.offset));
    return this.request<{ data: SubscriptionRow[]; total: number }>(
      `/admin/subscriptions?${searchParams}`,
    );
  }

  // Renewal Reminders
  async triggerMemberReminder(memberId: string) {
    return this.request<{ phoneNumber: string; templateKey: string }>(
      "/admin/reminders/trigger-member",
      {
        method: "POST",
        body: JSON.stringify({ memberId }),
      },
    );
  }

  async triggerBulkReminder(daysUntilExpiry: number) {
    return this.request<{ triggered: number; skipped: number; failed: number }>(
      "/admin/reminders/trigger-bulk",
      {
        method: "POST",
        body: JSON.stringify({ daysUntilExpiry }),
      },
    );
  }

  async getCareIntelligence(params: {
    from?: string;
    to?: string;
    county?: string;
    subCounty?: string;
  } = {}) {
    const searchParams = new URLSearchParams();
    if (params.from) searchParams.set("from", params.from);
    if (params.to) searchParams.set("to", params.to);
    if (params.county) searchParams.set("county", params.county);
    if (params.subCounty) searchParams.set("subCounty", params.subCounty);
    const qs = searchParams.toString();
    return this.request<import("./care-intelligence").CareIntelligenceDashboard>(
      `/admin/care-intelligence${qs ? `?${qs}` : ""}`,
    );
  }

  async getCareDataRoom(params: { from?: string; to?: string } = {}) {
    const searchParams = new URLSearchParams();
    if (params.from) searchParams.set("from", params.from);
    if (params.to) searchParams.set("to", params.to);
    const qs = searchParams.toString();
    return this.request<import("./care-intelligence").CareDataRoom>(
      `/admin/care-intelligence/data-room${qs ? `?${qs}` : ""}`,
    );
  }

  async getCareTargets() {
    return this.request<import("./care-intelligence").CareLoopTarget[]>(
      "/admin/care-intelligence/targets",
    );
  }

  async updateCareTarget(
    metricId: string,
    body: { targetValue: number; minSampleSize?: number; notes?: string },
  ) {
    return this.request(`/admin/care-intelligence/targets/${metricId}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  }

  async getCareExperiments() {
    return this.request<import("./care-intelligence").CareExperiment[]>(
      "/admin/care-intelligence/experiments",
    );
  }

  async createCareExperiment(body: {
    name: string;
    hypothesis: string;
    metricId: string;
    baseline?: number;
    target?: number;
    startDate: string;
    endDate?: string;
    owner?: string;
  }) {
    return this.request("/admin/care-intelligence/experiments", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async updateCareExperiment(
    id: string,
    body: { status?: string; result?: string; decision?: string },
  ) {
    return this.request(`/admin/care-intelligence/experiments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  }

  async getCareInsights() {
    return this.request<import("./care-intelligence").CareInsight[]>(
      "/admin/care-intelligence/insights",
    );
  }

  async getCareCohort(key: string) {
    return this.request<import("./care-intelligence").CareCohort>(
      `/admin/care-intelligence/cohorts/${key}`,
    );
  }

  // ─── Clinic WhatsApp numbers (OpenWA gateway) ──────────────────────────────

  async listClinicNumbers() {
    return this.request<ClinicNumber[]>("/admin/whatsapp/openwa/sessions");
  }

  async listClinicNumberShards() {
    return this.request<ClinicNumberShard[]>("/admin/whatsapp/openwa/shards");
  }

  async clinicNumberForClinic(clinicId: string) {
    return this.request<{ session: ClinicNumberDetail | null }>(
      `/admin/whatsapp/openwa/clinics/${clinicId}`,
    );
  }

  async linkClinicNumber(body: { clinicId?: string; label?: string }) {
    return this.request<ClinicNumber>("/admin/whatsapp/openwa/sessions", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async getClinicNumber(id: string) {
    return this.request<ClinicNumberDetail>(
      `/admin/whatsapp/openwa/sessions/${id}`,
    );
  }

  async clinicNumberQr(id: string) {
    return this.request<{ qr: string | null }>(
      `/admin/whatsapp/openwa/sessions/${id}/qr`,
    );
  }

  async clinicNumberPairingCode(id: string, phoneNumber?: string) {
    return this.request<{ pairingCode: string; status: string }>(
      `/admin/whatsapp/openwa/sessions/${id}/pairing-code`,
      {
        method: "POST",
        body: JSON.stringify(phoneNumber ? { phoneNumber } : {}),
      },
    );
  }

  async restartClinicNumber(id: string) {
    return this.request<ClinicNumber>(
      `/admin/whatsapp/openwa/sessions/${id}/start`,
      { method: "POST" },
    );
  }

  // ─── Bot WhatsApp instances ───────────────────────────────────────────────

  async listWhatsappInstances() {
    return this.request<AdminWhatsappOverview>("/admin/whatsapp/instances");
  }

  async syncWhatsappInstances() {
    return this.request<AdminWhatsappOverview>(
      "/admin/whatsapp/instances/sync",
      { method: "POST" },
    );
  }

  async getWhatsappInstance(id: string) {
    return this.request<AdminWhatsappInstance>(
      `/admin/whatsapp/instances/${id}`,
    );
  }

  async createWhatsappInstance(body: { label?: string; phoneNumber?: string }) {
    return this.request<AdminWhatsappInstance>("/admin/whatsapp/instances", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async updateWhatsappInstance(id: string, body: { label?: string }) {
    return this.request<AdminWhatsappInstance>(
      `/admin/whatsapp/instances/${id}`,
      { method: "PATCH", body: JSON.stringify(body) },
    );
  }

  async storeWhatsappInstanceKey(id: string, apiKey: string) {
    return this.request<AdminWhatsappInstance>(
      `/admin/whatsapp/instances/${id}/key`,
      { method: "PATCH", body: JSON.stringify({ apiKey }) },
    );
  }

  async activateWhatsappInstance(id: string) {
    return this.request<AdminWhatsappInstance>(
      `/admin/whatsapp/instances/${id}/activate`,
      { method: "POST" },
    );
  }

  async reconnectWhatsappInstance(id: string) {
    return this.request<AdminWhatsappInstance>(
      `/admin/whatsapp/instances/${id}/reconnect`,
      { method: "POST" },
    );
  }

  async relinkWhatsappInstance(id: string, phoneNumber: string) {
    return this.request<{
      instance: AdminWhatsappInstance;
      pairingCode: string | null;
      phoneNumber: string;
      next: string;
    }>(`/admin/whatsapp/instances/${id}/relink`, {
      method: "POST",
      body: JSON.stringify({ phoneNumber }),
    });
  }

  async whatsappPairingCode(id: string, phoneNumber?: string) {
    return this.request<{ pairingCode: string | null; status: string }>(
      `/admin/whatsapp/instances/${id}/pairing-code`,
      { method: "POST", body: JSON.stringify({ phoneNumber }) },
    );
  }

  async whatsappQr(id: string) {
    return this.request<{ qr: string | null; status: string | null }>(
      `/admin/whatsapp/instances/${id}/qr`,
    );
  }

  async deleteWhatsappInstance(id: string) {
    return this.request<void>(`/admin/whatsapp/instances/${id}`, {
      method: "DELETE",
    });
  }

  // ─── Bot conversations ────────────────────────────────────────────────────

  async listBotThreads(params: {
    instanceId?: string;
    memberId?: string;
    contactId?: string;
    status?: string;
    limit?: number;
  } = {}) {
    const search = new URLSearchParams();
    if (params.instanceId) search.set("instanceId", params.instanceId);
    if (params.memberId) search.set("memberId", params.memberId);
    if (params.contactId) search.set("contactId", params.contactId);
    if (params.status) search.set("status", params.status);
    if (params.limit) search.set("limit", String(params.limit));
    const query = search.toString();
    return this.request<AdminBotChatThread[]>(
      `/admin/bot-chat/threads${query ? `?${query}` : ""}`,
    );
  }

  async listBotThreadMessages(threadId: string, limit = 200) {
    return this.request<AdminBotChatMessage[]>(
      `/admin/bot-chat/threads/${threadId}/messages?limit=${limit}`,
    );
  }

  async botChatRetention() {
    return this.request<{ retentionDays: number; description: string }>(
      "/admin/bot-chat/retention",
    );
  }

  async purgeBotChat() {
    return this.request<{ threads: number; messages: number }>(
      "/admin/bot-chat/purge",
      { method: "POST" },
    );
  }

  async eraseBotChatMember(memberId: string) {
    return this.request<{
      threads: number;
      messages: number;
      aiHistoryEntries: number;
      llmCallLogs: number;
    }>(`/admin/bot-chat/members/${memberId}/erase`, { method: "POST" });
  }

  async exportBotChatMember(memberId: string) {
    return this.request<Record<string, unknown>>(
      `/admin/bot-chat/members/${memberId}/export`,
    );
  }

  // ===== Brand Context (retrievable brand / knowledge base) =====

  async listBrandContexts(params: {
    kind?: string;
    source?: string;
    active?: boolean;
    search?: string;
  } = {}) {
    const search = new URLSearchParams();
    if (params.kind) search.set("kind", params.kind);
    if (params.source) search.set("source", params.source);
    if (params.active !== undefined) {
      search.set("active", String(params.active));
    }
    if (params.search) search.set("search", params.search);
    const query = search.toString();
    return this.request<AdminBrandContextDocument[]>(
      `/admin/brand-context/documents${query ? `?${query}` : ""}`,
    );
  }

  async getBrandContext(id: string) {
    return this.request<AdminBrandContextDocument>(
      `/admin/brand-context/documents/${id}`,
    );
  }

  async createBrandContext(body: CreateBrandContextBody) {
    return this.request<AdminBrandContextDocument>(
      "/admin/brand-context/documents",
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
  }

  async updateBrandContext(
    id: string,
    body: Partial<CreateBrandContextBody>,
  ) {
    return this.request<AdminBrandContextDocument>(
      `/admin/brand-context/documents/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(body),
      },
    );
  }

  async deleteBrandContext(id: string) {
    return this.request<void>(
      `/admin/brand-context/documents/${id}`,
      {
        method: "DELETE",
      },
    );
  }

  async bulkDeleteBrandContext(ids: string[]) {
    return this.request<{ deleted: number }>(
      "/admin/brand-context/documents/bulk-delete",
      {
        method: "POST",
        body: JSON.stringify({ ids }),
      },
    );
  }

  async importBrandContext(body: ImportBrandContextBody) {
    return this.request<ImportBrandContextResult>("/admin/brand-context/import", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  /**
   * Uploads one context file. The backend accepts a single file per request
   * (multipart), extracts it into retrievable sections, keeps the raw bytes in
   * S3 and returns a summary. Archives such as zips are expanded server-side
   * into one document per entry.
   */
  async uploadBrandContextFile(
    file: File,
    fields?: { kind?: string; title?: string; active?: boolean },
  ) {
    const form = new FormData();
    form.append("file", file);
    if (fields?.kind) form.append("kind", fields.kind);
    if (fields?.title) form.append("title", fields.title);
    if (fields?.active !== undefined) {
      form.append("active", String(fields.active));
    }
    // requestForm keeps the browser-managed multipart boundary; `request`
    // would pin Content-Type: application/json and the upload would be
    // unparseable.
    return this.requestForm<ContextFileIngestResult>(
      "/admin/brand-context/files",
      { method: "POST", body: form },
    );
  }

  async listBrandContextVersions(id: string) {
    return this.request<AdminBrandContextVersion[]>(
      `/admin/brand-context/documents/${id}/versions`,
    );
  }

  async restoreBrandContextVersion(id: string, version: number) {
    return this.request<AdminBrandContextDocument>(
      `/admin/brand-context/documents/${id}/restore`,
      {
        method: "POST",
        body: JSON.stringify({ version }),
      },
    );
  }

  async previewBrandContext(query: string, kind?: string, topK?: number) {
    // The backend declares @Post('preview') with a JSON body, so the preview
    // must go through a POST rather than a query-string GET.
    return this.request<BrandContextPreview>("/admin/brand-context/preview", {
      method: "POST",
      body: JSON.stringify({ query, kind, topK }),
    });
  }

  // ─── Restricted WhatsApp field-data collection ────────────────────────────

  async listFieldDataContributors() {
    return this.request<FieldContributor[]>("/admin/field-data/contributors");
  }

  async createFieldDataContributor(body: {
    phoneNumber: string;
    displayName: string;
    role?: FieldContributorRole;
    organization?: string;
  }) {
    return this.request<FieldContributor>("/admin/field-data/contributors", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async updateFieldDataContributor(
    id: string,
    body: {
      displayName?: string;
      role?: FieldContributorRole;
      organization?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.request<FieldContributor>(
      `/admin/field-data/contributors/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(body),
      },
    );
  }

  async deleteFieldDataContributor(id: string) {
    return this.request<{ ok: true }>(`/admin/field-data/contributors/${id}`, {
      method: "DELETE",
    });
  }

  async listFieldDataSubmissions(
    params: {
      status?: FieldSubmissionStatus;
      contributorId?: string;
      limit?: number;
    } = {},
  ) {
    const search = new URLSearchParams();
    if (params.status) search.set("status", params.status);
    if (params.contributorId) search.set("contributorId", params.contributorId);
    if (params.limit) search.set("limit", String(params.limit));
    const query = search.toString();
    return this.request<FieldSubmission[]>(
      `/admin/field-data/submissions${query ? `?${query}` : ""}`,
    );
  }

  async getFieldDataSubmission(id: string) {
    return this.request<FieldSubmission>(`/admin/field-data/submissions/${id}`);
  }

  /**
   * Fetches restricted media as a Blob using the admin JWT. The media endpoint
   * requires authentication, so a plain public URL is never exposed.
   */
  async getFieldDataMediaBlob(id: string): Promise<Blob> {
    const headers: HeadersInit = {};
    const token = this.getToken();
    if (token) {
      (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${this.baseUrl}/admin/field-data/media/${id}`, {
      headers,
    });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorData = await response.json();
        errorMessage = parseApiError(errorData, response.status, errorMessage)
          .message;
      } catch {
        errorMessage = "Request failed";
      }

      if (response.status === 401 && typeof window !== "undefined") {
        localStorage.removeItem("admin-auth-storage");
        if (
          window.location.pathname.startsWith("/admin") &&
          window.location.pathname !== "/admin/login"
        ) {
          window.location.href = withCallbackUrl(
            "/admin/login",
            currentAppPath(),
          );
        }
      }

      throw new Error(errorMessage);
    }

    return response.blob();
  }

  async reviewFieldDataSubmission(
    id: string,
    body: {
      status: "PROCESSED" | "REJECTED" | "NEEDS_REVIEW";
      reviewNotes?: string;
      extracted?: unknown;
    },
  ) {
    return this.request<FieldSubmission>(
      `/admin/field-data/submissions/${id}/review`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
  }

  async reparseFieldDataSubmission(id: string) {
    return this.request<FieldSubmission>(
      `/admin/field-data/submissions/${id}/reparse`,
      { method: "POST" },
    );
  }

  // Care vouchers (admin only)

  async getVoucherStats() {
    return this.request<VoucherStats>("/admin/vouchers/stats");
  }

  async listVouchers(
    params: { status?: VoucherStatus; search?: string; limit?: number } = {},
  ) {
    const query = new URLSearchParams();
    if (params.status) query.set("status", params.status);
    if (params.search) query.set("search", params.search);
    if (params.limit != null) query.set("limit", String(params.limit));
    const suffix = query.toString();
    return this.request<Voucher[]>(
      `/admin/vouchers${suffix ? `?${suffix}` : ""}`,
    );
  }

  async getVoucher(id: string) {
    return this.request<Voucher>(`/admin/vouchers/${encodeURIComponent(id)}`);
  }

  async createVoucherBatch(body: {
    count: number;
    prefix?: string;
    note?: string;
    expiresAt?: string | null;
  }) {
    return this.request<{ batch: VoucherBatch; vouchers: Voucher[] }>(
      "/admin/vouchers/batches",
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
  }

  async redeemVoucher(
    id: string,
    body: { redeemedBy?: string; notes?: string } = {},
  ) {
    return this.request<Voucher>(
      `/admin/vouchers/${encodeURIComponent(id)}/redeem`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
  }

  async shareVoucher(id: string, channel: VoucherShareChannel) {
    return this.request<Voucher>(
      `/admin/vouchers/${encodeURIComponent(id)}/share`,
      {
        method: "POST",
        body: JSON.stringify({ channel }),
      },
    );
  }

  async voidVoucher(id: string) {
    return this.request<Voucher>(
      `/admin/vouchers/${encodeURIComponent(id)}/void`,
      { method: "POST" },
    );
  }

  /** Public endpoint — deliberately called without an admin JWT. */
  async verifyVoucher(code: string): Promise<VoucherVerification> {
    const response = await fetch(
      `${this.baseUrl}/public/foundation/vouchers/verify`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      },
    );

    if (!response.ok) {
      let message = `HTTP ${response.status}`;
      try {
        const data = await response.json();
        message = parseApiError(data, response.status, message).message;
      } catch {
        // Keep the HTTP status message when the body is not JSON.
      }
      throw new Error(message);
    }

    return (await response.json()) as VoucherVerification;
  }
}

// Types
export interface OverviewStats {
  members: {
    total: number;
    newToday: number;
    newThisWeek: number;
    newThisMonth: number;
  };
  subscriptions: {
    active: number;
    byTier: {
      BRONZE: number;
      SILVER: number;
      GOLD: number;
    };
  };
  revenue: {
    total: number;
    thisMonth: number;
  };
  payments: {
    pending: number;
    completedThisMonth: number;
    failedThisMonth: number;
  };
  sms: {
    today: number;
    thisWeek: number;
    thisMonth: number;
  };
}

export interface UserStats {
  signupsPerDay: { date: string; count: number }[];
  subscriptionDistribution: {
    tier: string;
    isActive: boolean;
    count: number;
  }[];
}

export interface PaymentStats {
  paymentsPerDay: {
    date: string;
    completed: number;
    failed: number;
    revenue: number;
  }[];
  paymentMethods: { method: string; count: number; totalAmount: number }[];
}

export interface TechnicalStats {
  sms: {
    today: number;
    thisWeek: number;
    thisMonth: number;
    total: number;
    byStatus: { status: string; count: number }[];
    recentLogs: {
      id: string;
      phoneNumber: string;
      status: string;
      createdAt: string;
    }[];
  };
  deviceTokens: { platform: string; count: number }[];
  blockchain: {
    transactionsByStatus: { status: string; count: number }[];
  };
}

export interface RecentSignup {
  id: string;
  phoneNumber: string;
  fullName: string | null;
  createdAt: string;
  subscription: { tier: string; isActive: boolean } | null;
}

export interface RecentPayment {
  id: string;
  amount: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
  member: { phoneNumber: string; fullName: string | null };
}

export interface AdminUser {
  id: string;
  phoneNumber: string;
  fullName: string | null;
  location: string | null;
  isVerified: boolean;
  createdAt: string;
  subscription: {
    tier: string;
    isActive: boolean;
    monthlyAmount: number;
    startDate: string;
  } | null;
  _count: { contributions: number; claims: number };
}

export interface AdminUserDetail extends AdminUser {
  contributions: any[];
  claims: any[];
  nfts: any[];
  deviceTokens: { id: string; platform: string; createdAt: string }[];
  stats: {
    totalContributed: number;
    contributionCount: number;
    claimCount: number;
    nftCount: number;
  };
}

export interface PaymentListResponse {
  data: any[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    totalAmount: number;
  };
}

export interface PaymentSummary {
  status: string;
  count: number;
  totalAmount: number;
}

export interface FinancialSummary {
  collected: { total: number; thisMonth: number; thisYear: number };
  disbursed: { total: number; thisMonth: number; thisYear: number };
  netBalance: number;
  recentDisbursals: Array<{
    id: string;
    amount: number;
    claimType: string;
    memberName: string;
    memberPhone: string;
    txHash: string | null;
    processedAt: string | null;
  }>;
}

export interface NotificationHistory {
  id: string;
  title: string;
  body: string;
  sentAt: string;
  sentTo: number;
  sentBy: string;
}

export interface SMSStats {
  todayCount: number;
  allTimeCount: number;
}

export interface NotificationRecord {
  id: string;
  type: "SMS" | "PUSH";
  recipientCount: number;
  message: string;
  status: "PENDING" | "SENT" | "DELIVERED" | "FAILED" | "PARTIAL";
  deliveryStats: {
    successCount: number;
    failureCount: number;
  };
  sentAt: string;
  sentBy: string;
}

export interface NotificationHistoryResponse {
  notifications: NotificationRecord[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ClinicNumber {
  id: string;
  provider: string;
  providerId: string;
  label: string | null;
  phoneNumber: string | null;
  status: string;
  gatewayUrl: string | null;
  clinicId: string | null;
  clinic?: { id: string; name: string } | null;
  lastCheckedAt: string | null;
  lastConnectedAt: string | null;
  createdAt: string;
}

export interface ClinicNumberDetail extends ClinicNumber {
  live?: { status?: string; lastError?: string | null } | null;
  liveError?: string;
}

export interface ClinicNumberShard {
  name: string;
  url: string;
  sessions: number;
  capacity: number;
  reachable: boolean;
  live?: { total: number; ready: number; disconnected: number; rssMb?: number };
}

export interface AdminWhatsappInstance {
  id: string;
  provider: string;
  providerId: string;
  label: string | null;
  phoneNumber: string | null;
  status: string;
  isActive: boolean;
  webhookUrl: string | null;
  hasStoredKey: boolean;
  keyFingerprint: string | null;
  lastCheckedAt: string | null;
  lastConnectedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminWhatsappOverview {
  instances: AdminWhatsappInstance[];
  activeInstanceId: string | null;
  plan: {
    name: string | null;
    maxInstances: number | null;
    maxApiCalls: number | null;
    status: string | null;
    endsAt: string | null;
  };
  slotsUsed: number;
  slotsRemaining: number | null;
  webhookUrl: string | null;
  webhookNote: string;
}

export interface AdminBotChatThread {
  id: string;
  instanceId: string | null;
  memberId: string | null;
  contactId: string;
  contactName: string | null;
  status: string;
  consentBasis: string | null;
  startedAt: string;
  lastMessageAt: string;
  messageCount: number;
  retentionUntil: string;
  erasedAt: string | null;
}

export interface AdminBotChatMessage {
  id: string;
  threadId: string;
  direction: "INBOUND" | "OUTBOUND";
  content: string;
  contentType: string;
  deliveryStatus: string;
  providerMessageId: string | null;
  sentAt: string;
}

// ─── Restricted WhatsApp field-data collection ──────────────────────────────

export type FieldContributorRole =
  | "DOCTOR"
  | "PHYSICIAN"
  | "HEALTH_PERSONNEL"
  | "NURSE";

export interface FieldContributor {
  id: string;
  phoneNumber: string;
  displayName: string;
  role: FieldContributorRole;
  organization: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type FieldSubmissionKind = "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO";

export type FieldSubmissionStatus =
  | "PENDING"
  | "PARSED"
  | "NEEDS_REVIEW"
  | "PROCESSED"
  | "REJECTED";

export interface FieldSubmission {
  id: string;
  contributorId: string;
  contributor: FieldContributor;
  memberId: string | null;
  providerMessageId: string | null;
  kind: FieldSubmissionKind;
  mimeType: string;
  fileKey: string;
  fileSize: number;
  originalFilename: string | null;
  caption: string | null;
  status: FieldSubmissionStatus;
  confidence: number | null;
  extracted: unknown;
  summary: string | null;
  parseError: string | null;
  missingFields: string[];
  needsAdminReview: boolean;
  reviewedAt: string | null;
  reviewerAdminId: string | null;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBrandContextDocument {
  id: string;
  kind: string;
  title: string | null;
  content: string;
  active: boolean;
  source: string;
  externalId: string | null;
  externalUrl: string | null;
  lastSyncedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBrandContextBody {
  kind?: string;
  title?: string;
  /**
   * The document body. Optional at the form level — the admin can supply a
   * file instead, in which case it is extracted server-side.
   */
  content?: string;
  active?: boolean;
  source?: string;
  externalId?: string;
  externalUrl?: string;
}

export interface ImportBrandContextBody {
  kind?: string;
  title?: string;
  content: string;
  active?: boolean;
  source?: string;
  externalId?: string;
  externalUrl?: string;
}

export interface ImportBrandContextResult {
  created: number;
  updated: number;
  deactivated: number;
  documents: AdminBrandContextDocument[];
}

/** Outcome of ingesting an uploaded context file. */
export interface ContextFileIngestResult {
  fileId: string;
  filename: string;
  /** How many retrievable sections the upload produced. */
  sections: number;
  created: number;
  updated: number;
  deactivated: number;
  /** Archive entries that could not be turned into text. */
  skipped: string[];
  /** True when an identical title + content was already stored. */
  duplicate: boolean;
}

/** A context file that has been uploaded and extracted (server-side record). */
export interface AdminBrandContextFile {
  id: string;
  filename: string;
  contentType: string;
  byteSize: number;
  sha256: string;
  storageKey: string;
  textStorageKey: string | null;
  status: string;
  extractError: string | null;
  extractedAt: string | null;
  sectionCount: number;
  kind: string;
  title: string | null;
  uploadedByAdminId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBrandContextVersion {
  id: string;
  documentId: string;
  version: number;
  kind: string;
  title: string | null;
  content: string;
  contentHash: string;
  source: string;
  externalRevision: string | null;
  changeType: string;
  createdByAdminId: string | null;
  createdAt: string;
}

export interface BrandContextPreview {
  query: string;
  kind: string;
  scanned: number;
  elapsedMs: number;
  matched: Array<{
    documentId: string;
    title: string | null;
    kind: string;
    score: number;
    content: string;
  }>;
  promptBlock: string;
  injectedChars: number;
}

// Care vouchers

export type VoucherStatus = "ISSUED" | "REDEEMED" | "EXPIRED" | "VOID";

export type VoucherShareChannel =
  | "WHATSAPP"
  | "FACEBOOK"
  | "INSTAGRAM"
  | "X"
  | "TIKTOK"
  | "REFERRAL"
  | "OTHER";

export interface VoucherBatch {
  id: string;
  name: string;
  codePrefix: string;
  note: string | null;
  total: number;
  createdByAdminId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Voucher {
  id: string;
  code: string;
  batchId: string;
  batch?: {
    id: string;
    name: string;
    codePrefix: string;
    note: string | null;
  };
  status: VoucherStatus;
  issuedToName: string | null;
  issuedToPhone: string | null;
  issuedAt: string;
  expiresAt: string | null;
  redeemedAt: string | null;
  redeemedByAdminId: string | null;
  redemptionNotes: string | null;
  sharedChannels: string[];
  createdAt: string;
  updatedAt: string;
}

export interface VoucherStats {
  total: number;
  issued: number;
  redeemed: number;
  expired: number;
  void: number;
  shared: number;
}

export interface VoucherVerification {
  valid: boolean;
  status?: string;
  redeemedAt?: string | null;
}

export const adminApi = new AdminApiClient(API_BASE_URL);

export interface AdminClinic {
  id: string;
  name: string;
  subCounty: string;
  physicalLocation: string;
  googleMapsLink?: string | null;
  operatingHours?: string;
  operatesOnWeekends?: boolean;
  leadDentistName: string;
  ownerPhone: string;
  managerName?: string;
  whatsappNumber: string;
  email?: string;
  mpesaTillOrPaybill: string;
  tillPaybillName: string;
  status: "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";
  rejectionReason?: string;
  approvedAt?: string;
  activeDentalChairs: number;
  kmpdcRegNumber?: string;
  // Geo fields
  latitude: number | null;
  longitude: number | null;
  // Branch fields
  parentClinicId: string | null;
  branchName: string | null;
  createdAt: string;
  _count: { staffUsers: number };
}

export interface SiteVisitMetrics {
  summary: {
    totalVisits: number;
    uniqueSessions: number;
    todayVisits: number;
    days: number;
  };
  visitsPerDay: { date: string; count: number }[];
  topReferrers: { referrer: string; count: number }[];
  topUtmSources: { source: string; count: number }[];
  topUtmCampaigns: { campaign: string; count: number }[];
  topPages: { page: string; count: number }[];
}

export interface RecipientFilters {
  packageTypes?: string[];
  dateJoinedFrom?: string;
  dateJoinedTo?: string;
  balanceMin?: string;
  balanceMax?: string;
  subscriptionStatus?: "active" | "inactive" | "all";
  singlePhoneNumber?: string;
  csvPhoneNumbers?: string[];
  subCounty?: string;
  tier?: string;
}

export interface SendNotificationRequest {
  type: "SMS" | "PUSH";
  filters: Record<string, string | string[]>;
  message: string;
}

export interface SendNotificationResponse {
  success: boolean;
  notificationId: string;
  recipientCount: number;
}

export interface PaymentDetailResponse {
  id: string;
  transactionId: string;
  userId: string;
  userPhone: string;
  userEmail: string;
  amount: number;
  status: string;
  subscriptionType: string;
  paymentFrequency: "MONTHLY" | "ANNUAL";
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  claimLimitsAssigned: boolean;
  claimLimitsAssignedAt?: string;
  statusHistory: Array<{
    status: string;
    timestamp: string;
    metadata?: any;
  }>;
  sasaPayData: {
    merchantRequestId?: string;
    checkoutRequestId?: string;
    mpesaReceiptNumber?: string;
  };
  relatedLinks: {
    userProfile: string;
    subscription: string;
    claims: string[];
  };
}

export interface MemberDetailResponse {
  id: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  location: string;
  registrationDate: string;
  accountStatus: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  subscription: {
    tier: "BRONZE" | "SILVER" | "GOLD";
    status: "ACTIVE" | "INACTIVE";
    startDate: string;
    paymentFrequency: "MONTHLY" | "ANNUAL";
    annualCapLimit: number;
    annualCapUsed: number;
    remainingLimit: number;
  };
  paymentHistory: Array<{
    id: string;
    transactionId: string;
    amount: number;
    status: string;
    createdAt: string;
  }>;
  claimSummary: {
    totalClaims: number;
    totalAmountClaimed: number;
    remainingLimit: number;
  };
  waitingPeriodStatus: {
    consultationsExtractions: {
      available: boolean;
      daysRemaining: number;
    };
    restorativeProcedures: {
      available: boolean;
      daysRemaining: number;
    };
  };
}

export interface AdminActionResponse {
  success: boolean;
  message: string;
  updatedRecord: any;
  auditLogId: string;
}

export interface ReconciliationReport {
  dateRange: {
    from: string;
    to: string;
  };
  summary: {
    totalPayments: number;
    matchedPayments: number;
    discrepancies: number;
  };
  discrepancies: Array<{
    paymentId: string;
    transactionId: string;
    localStatus: string;
    sasaPayStatus: string;
    amount: number;
    createdAt: string;
  }>;
}

export interface SmsMetricsResponse {
  allTimeTotal: number;
  todayCount: number;
  byStatus: { status: string; count: number }[];
  dailyBreakdown: { date: string; count: number }[];
}

export interface VoiceMetricsResponse {
  days: number;
  totalVoiceConversations: number;
  averageConfidence: number | null;
  lowConfidenceCount: number;
  byDay: { date: string; count: number; avgConfidence: number | null }[];
  recent: {
    id: string;
    occurredAt: string;
    memberId: string | null;
    sessionId: string | null;
    isVoice: boolean;
    transcriptLength: number | null;
    detectedLanguage: string | null;
    intent: string | null;
    intentConfidence: number | null;
    action: string | null;
    audioDuration: number | null;
  }[];
}

export interface AuditLogEntry {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string;
  timestamp: string;
  admin: {
    id: string;
    username: string;
  };
}

export interface Web3Stats {
  contract: {
    address: string | null;
    explorerUrl: string | null;
    network: string;
    rpc: string;
  };
  cases: {
    total: number;
    verified: number;
    rejected: number;
    pending: number;
    successRate: number;
  };
  recentVerified: {
    visitId: string;
    clinic: string;
    onChainTxHash: string | null;
    payoutTxHash: string | null;
    verifiedAt: string;
    explorerUrl: string | null;
  }[];
}

export interface FounderPhotoMeta {
  hasPhoto: boolean;
  url: string | null;
  updatedAt: string | null;
  mimeType: string | null;
}

export type FoundationInquiryKind =
  | "SCHOOL"
  | "VOLUNTEER"
  | "FACILITY"
  | "CONTACT";

export interface FoundationInquiryRow {
  id: string;
  kind: FoundationInquiryKind;
  formId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  summary: string | null;
  createdAt: string;
}

export interface FoundationInquiryList {
  items: FoundationInquiryRow[];
  total: number;
  page: number;
  limit: number;
}

export interface FoundationInquiryDetail extends FoundationInquiryRow {
  payload: Record<string, string | string[]>;
}

export interface FoundationClinicCard {
  id: string;
  name: string;
  location: string;
  chairs: number | null;
  isAnchor: boolean;
  isNamedPartner: boolean;
  hidden: boolean;
  logoUrl: string | null;
  logo: FounderPhotoMeta;
}

export interface FoundationImpactOverride {
  registeredMembers?: number | null;
  peopleReached?: number | null;
  peopleScreened?: number | null;
  treatmentsDone?: number | null;
  totalReferrals?: number | null;
  campsConducted?: number | null;
}

export interface FoundationClinicOverride {
  id: string;
  displayName?: string | null;
  location?: string | null;
  hidden?: boolean;
}

export interface FoundationImpactFigures {
  registeredMembers: number;
  peopleReached: number;
  peopleScreened: number;
  treatmentsDone: number;
  totalReferrals: number;
  campsConducted: number;
}

export type FoundationPlaybackRate = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

export interface FoundationHeroContent {
  videoUrl: string | null;
  posterUrl: string | null;
  playbackRate: FoundationPlaybackRate;
  autoplay: boolean;
  muted: boolean;
  loop: boolean;
}

export interface FoundationFounderVideo {
  videoUrl: string | null;
  posterUrl: string | null;
  caption: string | null;
  playbackRate: FoundationPlaybackRate;
  muted: boolean;
}

export interface FoundationMediaItem {
  id: string;
  kind: "image" | "video";
  src: string;
  posterUrl?: string | null;
  alt?: string | null;
  altSw?: string | null;
  caption?: string | null;
  captionSw?: string | null;
  href?: string | null;
  playbackRate?: FoundationPlaybackRate;
}

export interface FoundationCopyLocale {
  eyebrow?: string | null;
  h1?: string | null;
  subhead?: string | null;
  primaryCta?: string | null;
  secondaryCta?: string | null;
  challengeTitle?: string | null;
  pillarsTitle?: string | null;
  letterEyebrow?: string | null;
  letterTitle?: string | null;
  letterBody?: string | null;
  letterSummary?: string | null;
  involvedTitle?: string | null;
  involvedBody?: string | null;
}

export interface FoundationCopyOverrides {
  en?: FoundationCopyLocale;
  sw?: FoundationCopyLocale;
}

export interface FoundationNetwork {
  whatsappNumber: string | null;
  anchorClinicId: string | null;
  clinicalClassification: string | null;
  liveImpact: FoundationImpactFigures;
  publishedImpact: {
    registeredMembers: number | null;
    peopleReached: number | null;
    peopleScreened: number | null;
    treatmentsDone: number | null;
    totalReferrals: number | null;
    campsConducted: number | null;
  };
  impact: FoundationImpactFigures;
  clinics: FoundationClinicCard[];
  hero: FoundationHeroContent;
  founderVideo: FoundationFounderVideo;
  mediaItems: FoundationMediaItem[];
  copy: Required<FoundationCopyOverrides>;
  contentUpdatedAt: string | null;
}

export type AdminRole = "SUPER_ADMIN" | "JUNIOR_ADMIN" | "CUSTOMER_SERVICE";

export interface AdminUserRecord {
  id: string;
  username: string;
  phoneNumber: string | null;
  role: AdminRole;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLogin: string | null;
  createdAt: string;
}

/** The token is returned once here and is never stored on the server. */
export interface AdminInviteResult {
  admin: AdminUserRecord;
  inviteToken: string;
  expiresAt: string;
}

export interface AdminBookingProcedure {
  id: string;
  code: string;
  name: string;
  durationMinutes: number;
  isActive: boolean;
}

export interface DoctorAvailability {
  id: string;
  doctorId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface ClinicOperatingHour {
  id: string;
  clinicId: string;
  dayOfWeek: number;
  openTime: string | null;
  closeTime: string | null;
  isClosed: boolean;
}

export interface AdminDoctor {
  id: string;
  clinicId: string;
  name: string;
  title: string | null;
  specialty: string | null;
  isActive: boolean;
  consultationMinutes: number;
  bufferMinutes: number;
  availability: DoctorAvailability[];
}

export interface SubscriptionRow {
  memberId: string;
  memberName: string | null;
  phoneNumber: string | null;
  tier: "BRONZE" | "SILVER" | "GOLD";
  isActive: boolean;
  paymentFrequency: "MONTHLY" | "ANNUAL";
  firstSubscriptionDate: string | null;
  renewalDate: string | null;
  daysToExpiry: number | null;
}
