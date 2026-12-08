import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, Member } from './api';
import { currentAppPath, withCallbackUrl } from './redirect';

interface AuthState {
  member: Member | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  phoneNumber: string | null;
  otpSent: boolean;

  // Actions
  setPhoneNumber: (phone: string) => void;
  requestOtp: (phoneNumber: string) => Promise<void>;
  verifyOtp: (code: string) => Promise<void>;
  loginWithSession: (accessToken: string, member: Member) => void;
  logout: () => void;
  loadUser: () => Promise<void>;
  updateMember: (member: Member) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      member: null,
      isAuthenticated: false,
      isLoading: true,
      phoneNumber: null,
      otpSent: false,

      setPhoneNumber: (phone) => set({ phoneNumber: phone }),

      requestOtp: async (phoneNumber: string) => {
        await api.requestOtp(phoneNumber);
        set({ phoneNumber, otpSent: true });
      },

      verifyOtp: async (code: string) => {
        const phone = get().phoneNumber;
        if (!phone) throw new Error('Phone number not set');

        const { accessToken, member } = await api.verifyOtp(phone, code);
        api.setToken(accessToken);
        set({
          member,
          isAuthenticated: true,
          otpSent: false,
        });
      },

      loginWithSession: (accessToken: string, member: Member) => {
        api.setToken(accessToken);
        set({
          member,
          isAuthenticated: true,
          phoneNumber: member.phoneNumber,
          isLoading: false,
          otpSent: false,
        });
      },

      logout: () => {
        api.setToken(null);
        set({
          member: null,
          isAuthenticated: false,
          phoneNumber: null,
          isLoading: false,
          otpSent: false,
        });
      },

      loadUser: async () => {
        set({ isLoading: true });
        try {
          const token = api.getToken();
          if (!token) {
            set({ member: null, isAuthenticated: false, isLoading: false });
            return;
          }

          const member = await api.getMe();
          set({
            member,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (err) {
          const code = (err as Error & { code?: string }).code;
          if (code === 'CAPTCHA_REQUIRED') {
            set({ isLoading: false });
            if (typeof window !== 'undefined') {
              // Carry the page the user was on through the captcha detour.
              window.location.href = withCallbackUrl('/security-check', currentAppPath());
            }
            return;
          }
          api.setToken(null);
          set({
            member: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      },

      updateMember: (member) => set({ member }),
    }),
    {
      name: 'menodao-auth',
      partialize: (state) => ({
        // Only persist these fields
        member: state.member,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
