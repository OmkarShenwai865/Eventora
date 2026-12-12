export function Feedback({ kind = "error", children, className = "" }) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    info: "border-violet-100 bg-soft-violet text-midnight",
  };
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm ${styles[kind]} ${className}`}
      role={kind === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      {children}
    </div>
  );
}

export function LoadingState({ label = "Loading" }) {
  return (
    <div className="grid gap-4" role="status" aria-live="polite" aria-label={label}>
      <span className="sr-only">{label}</span>
      <div className="h-44 animate-pulse rounded-2xl bg-white shadow-sm" />
      <div className="h-44 animate-pulse rounded-2xl bg-white shadow-sm" />
    </div>
  );
}
