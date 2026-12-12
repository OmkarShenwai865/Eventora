import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/Button.jsx";
import { Feedback } from "../../components/Feedback.jsx";
import { useAuth } from "./AuthContext.jsx";
import { AuthFrame } from "./AuthFrame.jsx";
import { getApiErrorMessage } from "../../utils/formatters.js";

function AuthInput({ label, name, type = "text", value, onChange, autoComplete, autoFocus = false }) {
  return (
    <label className="grid gap-2 text-sm font-semibold text-midnight" htmlFor={name}>
      {label}
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        aria-required="true"
        className="min-h-12 w-full rounded-xl border border-border bg-white px-4 text-base font-normal text-primary outline-none transition placeholder:text-slate-400 focus:border-violet focus:ring-4 focus:ring-violet/15"
      />
    </label>
  );
}

function PasswordInput({ value, onChange, autoComplete = "current-password" }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <AuthInput
        label="Password"
        name="password"
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
      />
      <button
        type="button"
        aria-label={`${visible ? "Hide" : "Show"} password`}
        onClick={() => setVisible((shown) => !shown)}
        className="absolute bottom-3 right-3 rounded-lg px-2 py-1 text-xs font-semibold text-violet hover:bg-soft-violet focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet"
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password to continue.");
      return;
    }
    setPending(true);
    try {
      await login({ email: email.trim(), password });
      const destination = location.state?.from?.pathname || "/events";
      navigate(destination === "/login" || destination === "/register" ? "/events" : destination, { replace: true });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "We couldn’t sign you in. Please try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Welcome back"
      title="Welcome back"
      footer={<>New to Eventora? <Link className="font-semibold text-violet hover:underline" to="/register">Create an account</Link></>}
    >
      <p className="mt-3 text-sm leading-6 text-secondary">Sign in to find your next unforgettable experience.</p>
      <form className="mt-8 grid gap-5" onSubmit={handleSubmit} noValidate>
        {error && <Feedback>{error}</Feedback>}
        <AuthInput label="Email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" autoFocus />
        <PasswordInput value={password} onChange={(event) => setPassword(event.target.value)} />
        <Button type="submit" disabled={pending} className="mt-2 w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthFrame>
  );
}

export function RegistrationPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "", first_name: "", last_name: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function setField(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!form.email.trim() || !form.password) {
      setError("Enter your email and password to create an account.");
      return;
    }
    setPending(true);
    try {
      const details = { email: form.email.trim(), password: form.password };
      if (form.first_name.trim()) details.first_name = form.first_name.trim();
      if (form.last_name.trim()) details.last_name = form.last_name.trim();
      await register(details);
      navigate("/events", { replace: true });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "We couldn’t create your account. Please check your details."));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Join Eventora"
      title="Create your account"
      footer={<>Already have an account? <Link className="font-semibold text-violet hover:underline" to="/login">Sign in</Link></>}
    >
      <p className="mt-3 text-sm leading-6 text-secondary">A few details, then you’re ready to discover something memorable.</p>
      <form className="mt-7 grid gap-4" onSubmit={handleSubmit} noValidate>
        {error && <Feedback>{error}</Feedback>}
        <AuthInput label="Email" name="email" type="email" value={form.email} onChange={setField("email")} autoComplete="email" />
        <PasswordInput value={form.password} onChange={setField("password")} autoComplete="new-password" />
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthInput label="First name" name="first_name" value={form.first_name} onChange={setField("first_name")} autoComplete="given-name" />
          <AuthInput label="Last name" name="last_name" value={form.last_name} onChange={setField("last_name")} autoComplete="family-name" />
        </div>
        <Button type="submit" disabled={pending} className="mt-2 w-full">
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthFrame>
  );
}
