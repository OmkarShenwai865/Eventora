import { Link, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AppNavigation } from "./components/AppNavigation.jsx";
import { AuthProvider } from "./features/auth/AuthContext.jsx";
import { LoginPage, RegistrationPage } from "./features/auth/AuthPages.jsx";
import { RedirectAuthenticatedUser, RequireAuth, RequireStaff } from "./features/auth/RouteGuards.jsx";
import { EventDiscoveryPage } from "./features/events/EventDiscoveryPage.jsx";
import { BookingsPage } from "./features/bookings/BookingsPage.jsx";
import { AdminEventsPage } from "./features/admin/AdminEventsPage.jsx";
import { AdminLayout } from "./features/admin/AdminLayout.jsx";

function CustomerLayout() {
  return (
    <div className="min-h-screen bg-page text-primary">
      <AppNavigation />
      <main id="main-content" className="mx-auto w-full max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-page px-5 text-center text-primary">
      <section>
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-violet">404 · Event not found</p>
        <h1 className="mt-3 text-3xl font-bold">This page isn’t on the guest list.</h1>
        <p className="mt-3 text-secondary">The address may have changed. Head back to explore what’s on.</p>
        <Link to="/" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-violet px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet">Back to Eventora</Link>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<RedirectAuthenticatedUser />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegistrationPage />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<Navigate to="/events" replace />} />
            <Route path="/events" element={<EventDiscoveryPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
          </Route>
          <Route element={<RequireStaff />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin/events" element={<AdminEventsPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}
