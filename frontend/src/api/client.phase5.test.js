import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client.js";

function response(config, data = {}, status = 200) {
  return { config, data, status, statusText: "OK", headers: {} };
}

afterEach(() => {
  apiClient.defaults.adapter = axios.defaults.adapter;
  vi.restoreAllMocks();
});

beforeEach(() => {
  sessionStorage.clear();
});

describe("centralized API authentication", () => {
  it("adds the current access token to protected API requests", async () => {
    sessionStorage.setItem("eventora.auth", JSON.stringify({ access: "access-123", refresh: "refresh-123", user: {} }));
    const adapter = vi.fn(async (config) => response(config, []));
    apiClient.defaults.adapter = adapter;

    await apiClient.get("/events");

    expect(adapter.mock.calls[0][0].headers.Authorization).toBe("Bearer access-123");
  });

  it("refreshes an expired access token and retries the original request once", async () => {
    sessionStorage.setItem("eventora.auth", JSON.stringify({ access: "expired", refresh: "refresh-123", user: {} }));
    const adapter = vi.fn(async (config) => {
      if (config.url === "/token/refresh") return response(config, { access: "fresh-access" });
      if (config.headers.Authorization !== "Bearer fresh-access") {
        throw new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, response(config, {}, 401));
      }
      return response(config, [{ id: "event-1" }]);
    });
    apiClient.defaults.adapter = adapter;

    const result = await apiClient.get("/events");

    expect(result.data).toEqual([{ id: "event-1" }]);
    expect(adapter).toHaveBeenCalledTimes(3);
    expect(JSON.parse(sessionStorage.getItem("eventora.auth")).access).toBe("fresh-access");
  });

  it("shares one refresh request when concurrent API calls receive 401", async () => {
    sessionStorage.setItem("eventora.auth", JSON.stringify({ access: "expired", refresh: "refresh-123", user: {} }));
    let refreshes = 0;
    const adapter = vi.fn(async (config) => {
      if (config.url === "/token/refresh") {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 0));
        return response(config, { access: "fresh-access" });
      }
      if (config.headers.Authorization !== "Bearer fresh-access") {
        throw new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, response(config, {}, 401));
      }
      return response(config, []);
    });
    apiClient.defaults.adapter = adapter;

    await Promise.all([apiClient.get("/events"), apiClient.get("/bookings/me")]);

    expect(refreshes).toBe(1);
  });

  it("clears the stored session when refresh is rejected and does not loop", async () => {
    sessionStorage.setItem("eventora.auth", JSON.stringify({ access: "expired", refresh: "invalid", user: {} }));
    let attempts = 0;
    const adapter = vi.fn(async (config) => {
      attempts += 1;
      throw new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, response(config, {}, 401));
    });
    apiClient.defaults.adapter = adapter;

    await expect(apiClient.get("/events")).rejects.toMatchObject({ response: { status: 401 } });

    expect(attempts).toBe(2);
    expect(sessionStorage.getItem("eventora.auth")).toBeNull();
  });
});
