"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { adminApi } from "@/lib/admin-api";
import { useAdminStore } from "@/lib/admin-store";
import { resolveAdminCallbackUrl } from "@/lib/redirect";
import { Shield, Loader2, Eye, EyeOff, Lock, User } from "lucide-react";
import TurnstileWidget from "@/components/TurnstileWidget";
import { useCaptcha } from "@/hooks/useCaptcha";
import { isCaptchaEnabled } from "@/lib/captcha";
import { PasskeyLoginButton } from "@/components/PasskeyLoginButton";
import { hasPasskeyOnThisDevice } from "@/lib/passkeys";

function AdminLoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Where the guard found the user before it bounced them here.
  const callbackUrl = resolveAdminCallbackUrl(searchParams?.get("callbackUrl"));
  const { login, isAuthenticated, admin } = useAdminStore();
  const [byPhone, setByPhone] = useState(
    searchParams?.get("method") === "phone",
  );
  const [channel, setChannel] = useState<"sms" | "email">(
    searchParams?.get("setup") === "email" ? "email" : "sms",
  );
  const [phone, setPhone] = useState(""),
    [challenge, setChallenge] = useState(""),
    [code, setCode] = useState(""),
    [sending, setSending] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState(false);
  const [showFallback, setShowFallback] = useState(true);
  const {
    setCaptchaToken,
    clearCaptcha,
    requireCaptchaToken,
    captchaReady,
    captchaWidgetKey,
  } = useCaptcha();

  useEffect(() => {
    if (isAuthenticated) {
      router.replace(admin?.grantOnly ? "/admin/grants" : callbackUrl);
    }
  }, [isAuthenticated, callbackUrl, router, admin?.grantOnly]);

  useEffect(() => {
    const has = hasPasskeyOnThisDevice("admin");
    setEnrolled(has);
    setShowFallback(!has);
  }, []);

  const loginMutation = useMutation({
    mutationFn: () => adminApi.login(username, password, requireCaptchaToken()),
    onSuccess: (data) => {
      adminApi.setToken(data.accessToken);
      login(data.admin, data.accessToken);
      router.push(callbackUrl);
    },
    onError: (error: Error) => {
      clearCaptcha();
      setError(error.message || "Login failed");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password.trim()) {
      setError("Please enter username and password");
      return;
    }
    if (isCaptchaEnabled() && !captchaReady) {
      setError("Please complete the security check");
      return;
    }
    loginMutation.mutate();
  };

  const onPasskeySuccess = (data: {
    accessToken: string;
    admin: { id: string; username: string; role: string };
  }) => {
    adminApi.setToken(data.accessToken);
    login(data.admin, data.accessToken);
    router.push(callbackUrl);
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-gray-800 rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-600/20 mb-4">
              <Shield className="w-8 h-8 text-emerald-500" />
            </div>
            <h1 className="text-2xl font-bold text-white">Admin Portal</h1>
            <p className="text-gray-400 mt-1">
              {byPhone
                ? "Founder sign-in"
                : enrolled
                  ? "Use this device to sign in"
                  : "Sign in to access the dashboard"}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          {byPhone && !challenge && (
            <PasskeyLoginButton
              kind="founder"
              label="Use Face ID or fingerprint"
              className="mb-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/60 px-2 py-3 text-sm font-semibold text-emerald-200 hover:bg-emerald-900/30 disabled:opacity-50"
              getOptions={() => adminApi.webauthnLoginOptions()}
              verify={(credential) => adminApi.verifyFounderPasskey(credential)}
              onSuccess={(data) => {
                adminApi.setToken(data.accessToken);
                login(data.admin, data.accessToken);
                router.replace("/admin/grants");
              }}
              onError={() =>
                setError(
                  "Couldn’t use that passkey. Try again or sign in by SMS.",
                )
              }
            />
          )}
          {byPhone ? (
            <form
              className="space-y-5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (sending) return;
                setSending(true);
                setError(null);
                try {
                  if (!challenge) {
                    const result = await adminApi.requestGrantCode(
                      phone.replace(/[ ()-]/g, ""),
                      requireCaptchaToken(),
                      channel,
                    );
                    setChallenge(result.challenge);
                  } else {
                    const data = await adminApi.verifyGrantCode(
                      challenge,
                      code,
                      requireCaptchaToken(),
                    );
                    adminApi.setToken(data.accessToken);
                    login(data.admin, data.accessToken);
                    router.replace("/admin/grants");
                  }
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Sign-in failed");
                } finally {
                  setSending(false);
                  clearCaptcha();
                }
              }}
            >
              {challenge ? (
                <>
                  <p className="text-gray-300 text-sm">
                    {channel === "email"
                      ? "If first-time setup is available, check your Founder inbox and spam folder. Email codes stop after you register a passkey."
                      : "Check your linked mobile for an SMS."}{" "}
                    Enter the code within five minutes. Wait one minute before
                    requesting another code.
                  </p>
                  <label className="block text-gray-200">
                    Verification code
                    <input
                      required
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      value={code}
                      onChange={(e) =>
                        setCode(e.target.value.replace(/\D/g, ""))
                      }
                      className="mt-2 w-full rounded-lg bg-gray-700 px-4 py-3 text-white tracking-widest"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      setCode("");
                      setChallenge("");
                      setError(null);
                    }}
                    className="text-emerald-300 text-sm"
                  >
                    Change number or request a new code
                  </button>
                </>
              ) : (
                <>
                  <fieldset disabled={sending}>
                    <legend className="mb-2 text-sm text-gray-300">
                      Where should we send your code?
                    </legend>
                    <div className="grid grid-cols-2 rounded-lg bg-gray-900 p-1 gap-1">
                      {(["sms", "email"] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          aria-pressed={channel === method}
                          onClick={() => {
                            setChannel(method);
                            setError(null);
                          }}
                          className="rounded-md px-1 py-2.5 text-sm font-medium text-gray-300 aria-pressed:bg-gray-700 aria-pressed:text-white"
                        >
                          {method === "sms" ? "SMS" : "Setup email"}
                        </button>
                      ))}
                    </div>
                    {channel === "email" && (
                      <p className="mt-2 text-sm text-gray-300">
                        First sign-in only. Enter your linked number below. The
                        code goes to the Founder email on file.
                      </p>
                    )}
                  </fieldset>
                  <label className="block text-gray-200">
                    Founder mobile number
                    <input
                      required
                      type="tel"
                      autoComplete="tel"
                      placeholder="+254 7…"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-2 w-full rounded-lg bg-gray-700 px-4 py-3 text-white"
                    />
                  </label>
                </>
              )}
              <TurnstileWidget
                key={captchaWidgetKey}
                resetKey={captchaWidgetKey}
                onVerify={setCaptchaToken}
                onExpire={clearCaptcha}
                onError={clearCaptcha}
                theme="dark"
              />
              <button
                type="submit"
                disabled={sending || !captchaReady}
                className="w-full rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
              >
                {sending
                  ? "Please wait…"
                  : challenge
                    ? "Open Grant Engine"
                    : channel === "email"
                      ? "Send email code"
                      : "Send SMS code"}
              </button>
            </form>
          ) : (
            <>
              {enrolled && (
                <PasskeyLoginButton
                  kind="admin"
                  autoStart={enrolled}
                  username={username}
                  getOptions={(name) => adminApi.webauthnLoginOptions(name)}
                  verify={(credential) =>
                    adminApi.webauthnLoginVerify(credential)
                  }
                  onSuccess={onPasskeySuccess}
                  onError={(message) => {
                    setError(message);
                    setShowFallback(true);
                  }}
                />
              )}

              {!showFallback && (
                <button
                  type="button"
                  onClick={() => setShowFallback(true)}
                  className="mt-4 w-full text-sm text-gray-400 hover:text-gray-200"
                >
                  Use username and password instead
                </button>
              )}

              {showFallback && (
                <>
                  <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-gray-500">
                    <span className="h-px flex-1 bg-gray-700" />
                    or use password
                    <span className="h-px flex-1 bg-gray-700" />
                  </div>
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Username
                      </label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          autoComplete="username webauthn"
                          placeholder="Enter username"
                          className="w-full pl-10 pr-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                          className="w-full pl-10 pr-12 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                          autoComplete="current-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300"
                        >
                          {showPassword ? (
                            <EyeOff className="w-5 h-5" />
                          ) : (
                            <Eye className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <TurnstileWidget
                        key={captchaWidgetKey}
                        resetKey={captchaWidgetKey}
                        onVerify={setCaptchaToken}
                        onExpire={clearCaptcha}
                        onError={clearCaptcha}
                        theme="dark"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loginMutation.isPending || !captchaReady}
                      className="w-full py-3 bg-gray-700 text-white rounded-lg font-semibold hover:bg-gray-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loginMutation.isPending ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <Lock className="w-5 h-5" />
                          Sign in with password
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}

              {!enrolled && (
                <PasskeyLoginButton
                  kind="admin"
                  autoStart={false}
                  username={username}
                  getOptions={(name) => adminApi.webauthnLoginOptions(name)}
                  verify={(credential) =>
                    adminApi.webauthnLoginVerify(credential)
                  }
                  className="mt-4 w-full text-sm text-gray-400 hover:text-gray-200 inline-flex items-center justify-center gap-2 py-2"
                  onSuccess={onPasskeySuccess}
                  onError={(message) => setError(message)}
                />
              )}
            </>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              setByPhone(!byPhone);
              setChallenge("");
              setCode("");
              clearCaptcha();
              setError(null);
            }}
            className="mt-5 w-full text-sm font-medium text-emerald-300"
          >
            {byPhone ? "Use regular admin sign-in" : "Founder · Face ID or SMS"}
          </button>
          <div className="mt-6 text-center">
            <p className="text-gray-500 text-sm">
              Protected area. Authorized personnel only.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4" />
      }
    >
      <AdminLoginPageContent />
    </Suspense>
  );
}
