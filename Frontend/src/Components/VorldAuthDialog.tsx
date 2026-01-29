import { useState } from "react";
import { X, Mail, KeyRound } from "lucide-react";
import { VorldAuthService } from "../lib/authService";

interface VorldAuthDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const vorldAuthService = new VorldAuthService();

export function VorldAuthDialog({
  isOpen,
  onClose,
  onSuccess,
}: VorldAuthDialogProps) {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetState = () => {
    setStep("email");
    setEmail("");
    setOtp("");
    setLoading(false);
    setError(null);
    setInfo(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      const res = await vorldAuthService.sendEmailOTP(email.trim());
      if (res.success) {
        setInfo(res.message || "OTP sent successfully. Please check your email.");
        setStep("otp");
      } else {
        setError(res.error || "Failed to send OTP. Please try again.");
      }
    } catch (err) {
      setError("Something went wrong while sending OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      const res = await vorldAuthService.loginWithEmailOTP(
        email.trim(),
        otp.trim()
      );

      if (res.success) {
        onSuccess();
        resetState();
      } else {
        setError(res.error || "OTP verification failed. Please try again.");
      }
    } catch (err) {
      setError("Something went wrong while verifying OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Dialog */}
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Play with Vorld
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Secure passwordless login with email and OTP.
            </p>
          </div>
          <button
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-4">
          {step === "email" && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="vorld-email"
                  className="text-sm font-medium text-slate-800 dark:text-slate-100"
                >
                  Email address
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    id="vorld-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                    placeholder="you@example.com"
                    disabled={loading}
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/40 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              {info && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/40 rounded-lg px-3 py-2">
                  {info}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || !email.trim()}
                className="w-full py-2.5 bg-gradient-to-r from-indigo-500 to-amber-500 hover:from-indigo-600 hover:to-amber-600 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl shadow-lg flex items-center justify-center space-x-2 transition-all"
              >
                {loading ? (
                  <span>Sending code...</span>
                ) : (
                  <>
                    <span>Send OTP</span>
                    <Mail className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  We&apos;ve sent a one-time code to{" "}
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {email}
                  </span>
                  . Enter it below to continue.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="vorld-otp"
                  className="text-sm font-medium text-slate-800 dark:text-slate-100"
                >
                  OTP code
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <input
                    id="vorld-otp"
                    type="text"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-slate-100 tracking-[0.3em] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                    placeholder="• • • • • •"
                    disabled={loading}
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/40 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              {info && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/40 rounded-lg px-3 py-2">
                  {info}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setOtp("");
                    setError(null);
                    setInfo(null);
                  }}
                  className="w-full sm:flex-1 py-2.5 border border-slate-200 dark:border-slate-700 text-sm font-medium rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  disabled={loading}
                >
                  Change email
                </button>

                <button
                  type="submit"
                  disabled={loading || !otp.trim()}
                  className="w-full sm:flex-1 py-2.5 bg-gradient-to-r from-indigo-500 to-amber-500 hover:from-indigo-600 hover:to-amber-600 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl shadow-lg flex items-center justify-center space-x-2 transition-all"
                >
                  {loading ? (
                    <span>Verifying...</span>
                  ) : (
                    <>
                      <span>Verify &amp; Play</span>
                      <KeyRound className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

