import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi, clearAuthSession, readAuthSession, saveAuthSession } from "../../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readAuthSession());

  useEffect(() => {
    const onSessionExpired = () => setSession(null);
    window.addEventListener("eventora:session-expired", onSessionExpired);
    return () => window.removeEventListener("eventora:session-expired", onSessionExpired);
  }, []);

  const establishSession = useCallback((data) => {
    const nextSession = { access: data.access, refresh: data.refresh, user: data.user };
    saveAuthSession(nextSession);
    setSession(nextSession);
    return nextSession;
  }, []);

  const login = useCallback(async (credentials) => {
    const { data } = await authApi.login(credentials);
    return establishSession(data);
  }, [establishSession]);

  const register = useCallback(async (details) => {
    const { data } = await authApi.register(details);
    return establishSession(data);
  }, [establishSession]);

  const logout = useCallback(() => {
    clearAuthSession();
    setSession(null);
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    isAuthenticated: Boolean(session?.access && session?.user),
    login,
    register,
    logout,
  }), [session, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
