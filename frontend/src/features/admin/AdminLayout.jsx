import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { BrandMark } from "../../components/BrandMark.jsx";
import { Button } from "../../components/Button.jsx";

const navClass = ({ isActive }) => `flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet ${isActive ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/8 hover:text-white"}`;

export function AdminLayout() {
  const { user, logout } = useAuth();
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.email;

  return (
    <div className="min-h-screen bg-page text-primary lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="bg-midnight text-white lg:flex lg:min-h-screen lg:flex-col">
        <div className="flex min-h-16 items-center justify-between border-b border-white/10 px-4 sm:px-6 lg:min-h-20 lg:px-5">
          <NavLink to="/admin/events" aria-label="Eventora Admin home"><BrandMark inverse /></NavLink>
          <span className="rounded-full border border-violet-300/40 bg-violet/20 px-2.5 py-1 text-xs font-semibold text-violet-100">Staff</span>
        </div>
        <nav aria-label="Administrator navigation" className="flex gap-2 overflow-x-auto px-3 py-3 sm:px-5 lg:flex-1 lg:flex-col lg:gap-1 lg:px-3 lg:py-6">
          <NavLink to="/admin/events" className={navClass}>Event management</NavLink>
          <NavLink to="/events" className={navClass}>Explore Events</NavLink>
          <NavLink to="/bookings" className={navClass}>My Bookings</NavLink>
        </nav>
        <div className="hidden border-t border-white/10 p-4 lg:block">
          <p className="truncate px-2 text-sm font-medium text-slate-200" title={name}>{name}</p>
          <p className="px-2 pt-1 text-xs text-slate-400">Administrator</p>
          <Button variant="subtle" className="mt-3 w-full justify-start text-slate-200 hover:bg-white/10 hover:text-white" onClick={logout}>Log out</Button>
        </div>
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 lg:hidden">
          <span className="max-w-[65%] truncate text-xs text-slate-300">{name} · Administrator</span>
          <Button variant="subtle" className="min-h-9 px-2 text-xs text-slate-200 hover:bg-white/10 hover:text-white" onClick={logout}>Log out</Button>
        </div>
      </aside>
      <div className="min-w-0">
        <main id="main-content" className="mx-auto w-full max-w-[90rem] px-4 pb-12 pt-6 sm:px-6 lg:px-8 lg:pt-9">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
