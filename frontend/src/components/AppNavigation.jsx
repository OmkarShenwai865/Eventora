import { NavLink } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext.jsx";
import { BrandMark } from "./BrandMark.jsx";
import { Button } from "./Button.jsx";

const links = [
  { to: "/events", label: "Explore Events", compactLabel: "Explore" },
  { to: "/bookings", label: "My Bookings", compactLabel: "Bookings" },
];

export function AppNavigation() {
  const { user, logout } = useAuth();
  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.email;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-midnight text-white shadow-lg shadow-midnight/10">
      <nav className="mx-auto flex min-h-[4.25rem] max-w-7xl items-center justify-between gap-2 px-3 sm:min-h-[4.5rem] sm:gap-5 sm:px-6 lg:px-8" aria-label="Main navigation">
        <NavLink to="/events" aria-label="Eventora home" className="shrink-0">
          <BrandMark inverse compact />
        </NavLink>
        <div className="flex items-center gap-1 sm:gap-2">
          {links.map(({ to, label, compactLabel }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              className={({ isActive }) => `rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet sm:rounded-xl sm:px-3 sm:text-sm ${isActive ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/8 hover:text-white"}`}
            >
              <span className="sm:hidden">{compactLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </NavLink>
          ))}
          {user?.is_staff && (
            <NavLink
              to="/admin/events"
              aria-label="Admin"
              className={({ isActive }) => `rounded-lg px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet sm:rounded-xl sm:px-3 sm:text-sm ${isActive ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/8 hover:text-white"}`}
            >
              Admin
            </NavLink>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-violet/80 text-xs font-bold text-white md:hidden" aria-label={`${displayName} profile`}>
            {(user?.first_name?.[0] || user?.email?.[0] || "E").toUpperCase()}
          </span>
          <span className="hidden max-w-40 truncate text-sm text-slate-300 md:inline" title={displayName}>
            {displayName}
          </span>
          <Button variant="subtle" className="min-h-10 px-2 text-xs text-slate-200 hover:bg-white/10 hover:text-white sm:px-3 sm:text-sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </nav>
    </header>
  );
}
