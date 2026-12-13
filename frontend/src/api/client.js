import axios from "axios";

export const AUTH_STORAGE_KEY = "eventora.auth";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api",
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

let sessionRevision = 0;
let refreshInFlight = null;

export function readAuthSession() {
  if (typeof window === "undefined") return null;
  const stored = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
  if (!stored) return null;

  try {
    const session = JSON.parse(stored);
    if (
      typeof session?.access === "string" &&
      typeof session?.refresh === "string" &&
      session.user &&
      typeof session.user === "object"
    ) {
      return session;
    }
  } catch {
    // Treat malformed browser storage as an absent session.
  }

  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  return null;
}

export function saveAuthSession(session) {
  sessionRevision += 1;
  window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearAuthSession() {
  sessionRevision += 1;
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("eventora:session-expired"));
  }
}

function isPublicAuthenticationRequest(url = "") {
  return /^\/?(?:auth\/(?:login|register)|token\/refresh)(?:\?|$)/.test(url);
}

function emitSessionExpired() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("eventora:session-expired"));
  }
}

apiClient.interceptors.request.use((config) => {
  if (!isPublicAuthenticationRequest(config.url)) {
    const session = readAuthSession();
    if (session?.access) {
      config.headers.Authorization = `Bearer ${session.access}`;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || "";
    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._eventoraRetried ||
      isPublicAuthenticationRequest(url)
    ) {
      return Promise.reject(error);
    }

    const session = readAuthSession();
    if (!session?.refresh) {
      clearAuthSession();
      return Promise.reject(error);
    }

    const requestRevision = sessionRevision;
    if (!refreshInFlight || refreshInFlight.revision !== requestRevision) {
      const operation = { revision: requestRevision, promise: null };
      operation.promise = apiClient
        .post("/token/refresh", { refresh: session.refresh })
        .then(({ data }) => {
          const latestSession = readAuthSession();
          if (
            requestRevision !== sessionRevision ||
            !latestSession ||
            latestSession.refresh !== session.refresh
          ) {
            throw error;
          }
          window.sessionStorage.setItem(
            AUTH_STORAGE_KEY,
            JSON.stringify({ ...latestSession, access: data.access }),
          );
          return data.access;
        })
        .catch((refreshError) => {
          if (requestRevision === sessionRevision) clearAuthSession();
          throw refreshError;
        })
        .finally(() => {
          if (refreshInFlight === operation) refreshInFlight = null;
        });
      refreshInFlight = operation;
    }

    try {
      const access = await refreshInFlight.promise;
      if (requestRevision !== sessionRevision) return Promise.reject(error);
      originalRequest._eventoraRetried = true;
      originalRequest.headers.Authorization = `Bearer ${access}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

export const authApi = {
  login: (credentials) => apiClient.post("/auth/login", credentials),
  register: (details) => apiClient.post("/auth/register", details),
};

export const eventApi = {
  list: () => apiClient.get("/events"),
  search: (params) => apiClient.get("/events/search", { params }),
  book: (eventId, tickets) => apiClient.post(`/events/${eventId}/book`, { tickets }),
};

export const bookingApi = {
  mine: () => apiClient.get("/bookings/me"),
  cancel: (bookingId) => apiClient.post(`/bookings/${bookingId}/cancel`),
};

export const adminEventApi = {
  list: () => apiClient.get("/events"),
  search: (params) => apiClient.get("/events/search", { params }),
  create: (event) => apiClient.post("/events", event),
  update: (eventId, event) => apiClient.put(`/events/${eventId}`, event),
  remove: (eventId) => apiClient.delete(`/events/${eventId}`),
  addSeats: (eventId, seats) => apiClient.post(`/events/${eventId}/add-seats`, { seats }),
};
