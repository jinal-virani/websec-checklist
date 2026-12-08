"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../lib/api";
import { passwordChecks, validateEmail, validatePassword } from "../../lib/validation";

const EMPTY = { name: "", email: "", password: "" };

function EyeIcon({ off = false }) {
  return off ? (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M3 3l18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 9 4.5 9 6 0 .8-.9 2.2-2.4 3.5M6.4 7.7C4.5 9 3 10.7 3 12c0 1.5 4 6 9 6 1.7 0 3.2-.5 4.5-1.2"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M3 12c0-1.5 4-6 9-6s9 4.5 9 6-4 6-9 6-9-4.5-9-6z"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export default function LoginPage() {
  const [mode, setMode] = useState("login"); // login | register
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");            // form / server level error
  const [emailError, setEmailError] = useState("");  // shown under the email field
  const [passwordError, setPasswordError] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [notice, setNotice] = useState("");          // success message (after register)
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const isRegister = mode === "register";

  const checks = useMemo(() => passwordChecks(form.password), [form.password]);
  const emailFormat = form.email.trim()
    ? validateEmail(form.email, { allowDisposable: !isRegister, allowPlaceholder: !isRegister })
    : null;

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
    setError("");
    setNotice("");

    if (key === "email") {
      setEmailError("");
      // Live feedback after the first blur or once the user has typed "@".
      if (emailTouched || value.includes("@")) {
        const result = validateEmail(value, { allowDisposable: !isRegister, allowPlaceholder: !isRegister });
        setEmailError(value.trim() && !result.ok ? result.error : "");
      }
    }
    if (key === "password" && passwordError) setPasswordError("");
  };

  function onEmailBlur() {
    setEmailTouched(true);
    if (!form.email.trim()) return setEmailError("");
    const result = validateEmail(form.email, { allowDisposable: !isRegister, allowPlaceholder: !isRegister });
    setEmailError(result.ok ? "" : result.error);
  }

  function onPasswordBlur() {
    if (!isRegister || !form.password) return;
    const result = validatePassword(form.password);
    setPasswordError(result.ok ? "" : result.error);
  }

  // Already logged in? go to the main page.
  useEffect(() => { api.me().then(() => { window.location.href = "/"; }).catch(() => {}); }, []);

  function switchMode(next) {
    setMode(next);
    setForm(EMPTY);
    setError("");
    setEmailError("");
    setPasswordError("");
    setEmailTouched(false);
    setNotice("");
    setShowPassword(false);
    setBusy(false);
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setEmailError("");
    setPasswordError("");
    setNotice("");
    setEmailTouched(true);

    if (isRegister && form.name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      nameRef.current?.focus();
      return;
    }

    const emailCheck = validateEmail(form.email, { allowDisposable: !isRegister, allowPlaceholder: !isRegister });
    if (!emailCheck.ok) {
      setEmailError(emailCheck.error);
      emailRef.current?.focus();
      return;
    }

    if (isRegister) {
      const passwordCheck = validatePassword(form.password);
      if (!passwordCheck.ok) {
        setPasswordError(passwordCheck.error);
        passwordRef.current?.focus();
        return;
      }
    } else if (!form.password) {
      setPasswordError("Password is required.");
      passwordRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      if (isRegister) {
        await api.register({ name: form.name.trim(), email: emailCheck.value, password: form.password });
        // Registration does not create a session: send the user to the login view.
        setMode("login");
        setForm({ name: "", email: emailCheck.value, password: "" });
        setEmailTouched(false);
        setShowPassword(false);
        setNotice("Account created successfully. Please log in.");
      } else {
        await api.login({ email: emailCheck.value, password: form.password });
        window.location.href = "/";
        return;
      }
    } catch (err) {
      if (isRegister && /email/i.test(err.message)) setEmailError(err.message);
      else if (isRegister && /password/i.test(err.message)) setPasswordError(err.message);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <h1>{isRegister ? "Create account" : "Log in"}</h1>
      <p className="muted">
        {isRegister
          ? "Your assessments are private to your account. After registering you will be taken to the login page."
          : "Your assessments are private to your account."}
      </p>

      {/* key remounts the form when the mode changes, so fields are always empty */}
      <form key={mode} className="panel auth-form" onSubmit={submit} noValidate>
        {notice && <p className="notice success" role="status">{notice}</p>}

        {isRegister && (
          <label>Name
            <input ref={nameRef} name="fullname" value={form.name} onChange={set("name")} required
              minLength={2} maxLength={60} autoComplete="name" />
          </label>
        )}

        <label>Email
          <input ref={emailRef} name="user-email" type="email" inputMode="email" value={form.email}
            onChange={set("email")} onBlur={onEmailBlur} required maxLength={254}
            autoComplete={isRegister ? "email" : "username"} autoCapitalize="none" autoCorrect="off" spellCheck={false}
            aria-invalid={emailError ? "true" : "false"} aria-describedby={emailError ? "email-error" : undefined}
            className={emailError ? "invalid" : ""} />
        </label>
        {/* {isRegister && (
          <span id="email-help" className="muted">
            Use a valid, permanent email address. Disposable/temporary domains are blocked and
            placeholder emails like abc@gmail.com are not accepted.
          </span>
        )} */}
        {emailError && <span id="email-error" className="field-error" role="alert">{emailError}</span>}
        {!emailError && emailTouched && emailFormat?.ok && (
          !isRegister && emailFormat.placeholder ? (
            <span className="field-warn">
              Placeholder/test email detected. Existing accounts can still log in; new accounts need a real email.
            </span>
          ) : (
            <span className="field-ok">
              ✓ Email format is valid{isRegister ? " — you can log in right after registering." : "."}
            </span>
          )
        )}

        <label>Password
          <span className="password-wrap">
            <input ref={passwordRef} name="user-pass" type={showPassword ? "text" : "password"} value={form.password}
              onChange={set("password")} onBlur={onPasswordBlur} required
              minLength={isRegister ? 10 : 1} maxLength={72}
              autoComplete={isRegister ? "new-password" : "current-password"}
              autoCapitalize="none" spellCheck={false}
              aria-invalid={passwordError ? "true" : "false"} aria-describedby={passwordError ? "password-error" : undefined}
              className={passwordError ? "invalid" : ""} />
            <button
              type="button"
              className="eye-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              title={showPassword ? "Hide password" : "Show password"}
            >
              <EyeIcon off={showPassword} />
            </button>
          </span>
        </label>
        {isRegister && (
          <ul className="pw-rules" aria-label="Password requirements">
            {checks.map((check) => (
              <li key={check.id} className={check.ok ? "ok" : "bad"}>
                <span aria-hidden="true">{check.ok ? "✓" : "○"}</span> {check.label}
              </li>
            ))}
          </ul>
        )}
        {passwordError && <span id="password-error" className="field-error" role="alert">{passwordError}</span>}

        {error && <span className="error" role="alert">{error}</span>}

        <button type="submit" disabled={busy}>
          {busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}
        </button>
      </form>

      <button className="ghost auth-switch" onClick={() => switchMode(isRegister ? "login" : "register")}>
        {isRegister ? "Have an account? Log in" : "New here? Create an account"}
      </button>
    </div>
  );
}
