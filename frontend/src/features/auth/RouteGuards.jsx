import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  return isAuthenticated
    ? <Outlet />
    : <Navigate to="/login" replace state={{ from: location }} />;
}

export function RedirectAuthenticatedUser() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/events" replace /> : <Outlet />;
}

export function RequireStaff({ children }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!user.is_staff) return <Navigate to="/events" replace />;
  return children ?? <Outlet />;
}
