export function Button({ variant = "primary", className = "", type = "button", ...props }) {
  const variants = {
    primary: "bg-violet text-white shadow-sm hover:bg-violet-dark focus-visible:outline-violet",
    secondary: "border border-border bg-white text-midnight hover:bg-soft-violet focus-visible:outline-violet",
    danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600",
    subtle: "text-secondary hover:bg-slate-100 focus-visible:outline-violet",
  };
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
