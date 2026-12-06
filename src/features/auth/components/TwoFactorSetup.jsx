import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import QRCode from "qrcode";
import "../styles/auth.css";
import "../styles/TwoFactor.css";
import loginBg from "../assets/Logo.png";
import { handleOTPChange, handleOTPKeyDown, handleOTPPaste } from "../utils/otpHelpers";
import { postAuth, extractAuthToken } from "../utils/authApi";

/* ── Scannable QR Code generated from backend otpauthUri ── */
function QRCodeDisplay({ otpauthUri }) {
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    if (!otpauthUri) return;
    let cancelled = false;
    QRCode.toDataURL(otpauthUri, {
      width: 220,
      margin: 1,
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [otpauthUri]);

  return (
    <div className="tfs-qr-wrap">
      <div className="tfs-qr-box">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="Authenticator QR Code"
            className="tfs-qr-svg"
            style={{ borderRadius: 6 }}
          />
        ) : (
          <span className="tfs-qr-hint">Generating QR…</span>
        )}
      </div>
      <p className="tfs-qr-hint">Scan with your authenticator app</p>
      <p className="tfs-qr-apps">Google Authenticator · Authy · 1Password</p>
    </div>
  );
}

/* ── Secret Key Display ─────────────────────────────────── */
function SecretKey({ manualKey }) {
  const [copied, setCopied] = useState(false);
  const rawKey = (manualKey || "").replace(/\s/g, "");
  const formattedKey = rawKey.match(/.{1,4}/g)?.join(" ") || manualKey || "";

  const handleCopy = () => {
    if (!rawKey) return;
    navigator.clipboard.writeText(rawKey).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!rawKey) return null;

  return (
    <div className="tfs-secret-wrap">
      <span className="tfs-secret-label">Or enter manually</span>
      <div className="tfs-secret-row">
        <code className="tfs-secret-key">{formattedKey}</code>
        <button type="button" className="tfs-copy-btn" onClick={handleCopy} title="Copy key">
          {copied ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2"/>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

/* ── Main Component ─────────────────────────────────────── */
export default function TwoFactorSetup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { registrationId, otpauthUri, manualKey } = location.state || {};

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [success, setSuccess] = useState(false);

  const otpRefs = useRef([]);

  // Auto-focus first OTP box on mount
  useEffect(() => {
    setTimeout(() => otpRefs.current[0]?.focus(), 100);
  }, []);

  const handleConfirm = async () => {
    if (!registrationId) {
      setError("Registration session expired. Please start over.");
      return;
    }
    const code = otp.join("");
    if (code.length !== 6) {
      setError("Please enter all 6 digits.");
      return;
    }
    setError("");
    setInvalid(false);
    setIsConfirming(true);

    try {
      const { ok, data, rawText, errorMessage } = await postAuth("/api/registration/final", {
        registrationId,
        code,
      });

      setIsConfirming(false);

      if (!ok) {
        setInvalid(true);
        setError(errorMessage || "Invalid authenticator code.");
        setTimeout(() => setOtp(["", "", "", "", "", ""]), 600);
        return;
      }

      const token = extractAuthToken(data, rawText);
      if (token) localStorage.setItem("token", token);

      setSuccess(true);
      // Show success screen briefly, then redirect to the chat app
      setTimeout(() => navigate("/app"), 2000);
    } catch {
      setIsConfirming(false);
      setInvalid(true);
      setError("Unable to complete registration. Please try again.");
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Enter") { e.preventDefault(); handleConfirm(); }
    else handleOTPKeyDown(index, e, otp, otpRefs);
  };

  const handleOTPChangeWithReset = (index, value, currentOtp, setCurrentOtp, refs) => {
    if (invalid) { setInvalid(false); setError(""); }
    handleOTPChange(index, value, currentOtp, setCurrentOtp, refs);
  };

  /* ── Success State ── */
  if (success) {
    return (
      <div className="login-root">
        <div className="top-left-app-name">
          <img src={loginBg} alt="BeyondChat Logo" className="app-logo"/>
          <span>BeyondChat</span>
        </div>
        <div className="login-wrapper">
          <div className="login-card tfa-success-card">
            <div className="tfa-success-ring">
              <svg viewBox="0 0 24 24" fill="none" className="tfa-success-check">
                <circle cx="12" cy="12" r="10" stroke="url(#setupSuccessGrad)" strokeWidth="1.5"/>
                <path d="M8 12L11 15L16 9" stroke="url(#setupSuccessGrad)" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round"/>
                <defs>
                  <linearGradient id="setupSuccessGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#34d399"/>
                    <stop offset="100%" stopColor="#10b981"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <h2 className="tfa-success-title">2FA Enabled!</h2>
            <p className="tfa-success-sub">Your account is now secured. Redirecting to your account…</p>
            <span className="footer-text">Encrypted • Real-time • Limitless</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="register-root">
      <div className="top-left-app-name">
        <img src={loginBg} alt="BeyondChat Logo" className="app-logo"/>
        <span>BeyondChat</span>
      </div>

      <div className="register-wrapper">
        <div className="register-card tfa-card tfs-card">

          {/* 5-step journey indicator — step 5 active */}
          <div className="reg-step-indicator tfs-step-indicator">
            {["Email","Verify","Details","Account","2FA"].map((label, i) => {
              const num = i + 1;
              const isCompleted = num < 5;
              const isActive = num === 5;
              return (
                <div key={num} className="reg-step-row">
                  <div className={`reg-step-item ${isCompleted ? "completed" : isActive ? "active" : ""}`}>
                    <div className="reg-step-circle">
                      {isCompleted ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                          strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                          width="13" height="13">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                      ) : (
                        <span>{num}</span>
                      )}
                    </div>
                    <span className="reg-step-label">{label}</span>
                  </div>
                  {i < 4 && (
                    <div className={`reg-step-line ${isCompleted ? "completed" : ""}`}/>
                  )}
                </div>
              );
            })}
          </div>

          <h1 className="logo tfa-title">Secure Your Account</h1>
          <p className="tagline tfa-tagline">Scan the QR code with your authenticator app</p>

          {/* QR code & Secret key from Step 4 */}
          {otpauthUri ? (
            <>
              <QRCodeDisplay otpauthUri={otpauthUri} />
              <SecretKey manualKey={manualKey} />
            </>
          ) : (
            <div className="error-message tfa-error" style={{ marginTop: 12 }}>
              Registration session missing or expired.{" "}
              <button
                type="button"
                className="tfa-resend-btn"
                onClick={() => navigate("/register")}
              >
                Start over
              </button>
            </div>
          )}

          {/* OTP confirm entry */}
          <p className="tfa-instruction" style={{ marginTop: 12, marginBottom: 12 }}>
            Enter the 6-digit code from your app to confirm setup.
          </p>

          <div className={`otp-container tfa-otp-container ${invalid ? "otp-shake" : ""}`}>
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={el => (otpRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={e => handleOTPChangeWithReset(index, e.target.value, otp, setOtp, otpRefs)}
                onKeyDown={e => handleKeyDown(index, e)}
                onPaste={index === 0 ? e => handleOTPPaste(e, setOtp, otpRefs) : undefined}
                className={`otp-box ${invalid ? "otp-box--invalid" : digit ? "otp-box--filled" : ""}`}
                disabled={isConfirming}
                autoComplete="one-time-code"
              />
            ))}
          </div>

          {error && <div className="error-message tfa-error">{error}</div>}

          <button
            className={`connect-btn tfa-verify-btn ${isConfirming ? "tfa-verifying" : ""}`}
            onClick={handleConfirm}
            disabled={isConfirming}
            style={{ marginTop: 8 }}
          >
            {isConfirming ? (
              <span className="tfa-spinner-row">
                <span className="tfa-spinner"/> Verifying…
              </span>
            ) : "ENABLE 2FA"}
          </button>

          <span className="footer-text" style={{ marginTop: 12 }}>Encrypted • Real-time • Limitless</span>
        </div>
      </div>
    </div>
  );
}
