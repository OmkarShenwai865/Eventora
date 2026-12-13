import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import App from "./App.jsx";
import { apiClient } from "./api/client.js";

const customer = {
  id: 31,
  email: "customer@example.test",
  first_name: "Aarav",
  last_name: "Mehta",
  is_staff: false,
};

const event = {
  id: "a2a8f855-6457-4b90-a797-c0c9b7ff2620",
  event_code: "EVT-MUM-MUSIC",
  name: "Mumbai Indie Nights",
  venue: "NCPA, Mumbai",
  category: "Music",
  starts_at: "2027-01-15T19:30:00Z",
  ticket_price: "1200.00",
  available_seats: 18,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

const booking = {
  id: "ddca5034-274d-4c2e-bf39-cd3da4a7e49e",
  event_id: event.id,
  event_name: event.name,
  event_starts_at: event.starts_at,
  tickets: 2,
  unit_price: "1100.00",
  total_price: "2200.00",
  booked_at: "2026-12-10T11:00:00Z",
  status: "confirmed",
  cancelled_at: null,
  can_cancel: true,
  available_seats: 18,
};

function renderApp(path = "/events") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function seedSession(user = customer) {
  sessionStorage.setItem(
    "eventora.auth",
    JSON.stringify({ access: "test-access", refresh: "test-refresh", user }),
  );
}

function mockEvents(searchData = [event], initialData = [event]) {
  vi.spyOn(apiClient, "get").mockImplementation(async (url) =>
    url === "/events/search" ? { data: searchData } : { data: initialData },
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  sessionStorage.clear();
});

describe("Phase 5 customer application behavior", () => {
  it("redirects an unauthenticated visitor to the login page", async () => {
    renderApp("/events");

    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
  });

  it("shows a labeled login form and validates required credentials", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, "post");
    renderApp("/login");

    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/email.*password|required/i);
    expect(post).not.toHaveBeenCalled();
  });

  it("toggles password visibility with an accessible control", async () => {
    const user = userEvent.setup();
    renderApp("/login");

    const password = screen.getByLabelText(/^password$/i);
    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: /show password/i }));
    expect(password).toHaveAttribute("type", "text");
  });

  it("submits login credentials and establishes the returned user session", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { user: customer, access: "issued-access", refresh: "issued-refresh" },
    });
    mockEvents();
    renderApp("/login");

    await user.type(screen.getByLabelText(/email/i), "customer@example.test");
    await user.type(screen.getByLabelText(/^password$/i), "Good-password-123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("heading", { name: /make moments\. not just plans\./i })).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith("/auth/login", {
      email: "customer@example.test",
      password: "Good-password-123!",
    });
    expect(screen.getByText("Aarav Mehta")).toBeInTheDocument();
    expect(sessionStorage.getItem("eventora.auth")).toContain("issued-access");
  });

  it("shows a consistent login error without exposing account existence", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "post").mockRejectedValue({
      response: { status: 401, data: { detail: "Invalid email or password." } },
    });
    renderApp("/login");

    await user.type(screen.getByLabelText(/email/i), "unknown@example.test");
    await user.type(screen.getByLabelText(/^password$/i), "wrong-password");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/invalid email or password/i);
  });

  it("renders registration fields and links back to login", () => {
    renderApp("/register");

    expect(screen.getByRole("heading", { name: /create your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login");
  });

  it("registers a regular user and never submits privilege fields", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { user: customer, access: "new-access", refresh: "new-refresh" },
    });
    mockEvents();
    renderApp("/register");

    await user.type(screen.getByLabelText(/email/i), customer.email);
    await user.type(screen.getByLabelText(/^password$/i), "Good-password-123!");
    await user.type(screen.getByLabelText(/first name/i), "Aarav");
    await user.type(screen.getByLabelText(/last name/i), "Mehta");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/auth/register", {
      email: customer.email,
      password: "Good-password-123!",
      first_name: "Aarav",
      last_name: "Mehta",
    }));
    expect(apiClient.post.mock.calls[0][1]).not.toHaveProperty("is_staff");
    expect(apiClient.post.mock.calls[0][1]).not.toHaveProperty("is_superuser");
  });

  it("shows authenticated navigation and clears the session on logout", async () => {
    const user = userEvent.setup();
    seedSession();
    mockEvents();
    renderApp();

    expect(await screen.findByRole("link", { name: /explore events/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /my bookings/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /log out/i }));
    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
    expect(sessionStorage.getItem("eventora.auth")).toBeNull();
  });

  it("shows staff a functional admin destination while retaining customer navigation", async () => {
    seedSession({ ...customer, is_staff: true });
    mockEvents();
    renderApp();

    expect(await screen.findByRole("heading", { name: /make moments\. not just plans\./i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /admin/i })).toHaveAttribute("href", "/admin/events");
    expect(screen.getByRole("link", { name: /explore events/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /my bookings/i })).toBeInTheDocument();
  });

  it("loads and displays real upcoming Event fields with INR pricing", async () => {
    seedSession();
    mockEvents();
    renderApp();

    const card = await screen.findByRole("article", { name: /mumbai indie nights/i });
    expect(within(card).getByText("Music")).toBeInTheDocument();
    expect(within(card).getByText("NCPA, Mumbai")).toBeInTheDocument();
    expect(within(card).getByText(/16 jan 2027/i)).toBeInTheDocument();
    expect(within(card).getByText(/₹1,200/)).toBeInTheDocument();
    expect(within(card).getByLabelText(/18 seats/i)).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/events");
  });

  it("submits name, venue, category, date, and price search filters using the API contract", async () => {
    const user = userEvent.setup();
    seedSession();
    mockEvents([]);
    renderApp();

    await user.type(screen.getByRole("searchbox", { name: /search events/i }), "indie");
    await user.click(screen.getByRole("button", { name: /advanced filters/i }));
    await screen.findByRole("option", { name: "Music" });
    await user.selectOptions(screen.getByLabelText(/category/i), "Music");
    await user.type(screen.getByLabelText(/venue/i), "Mumbai");
    await user.type(screen.getByLabelText(/date from/i), "2027-01-01T00:00");
    await user.type(screen.getByLabelText(/date to/i), "2027-02-01T00:00");
    await user.type(screen.getByLabelText(/minimum price/i), "500");
    await user.type(screen.getByLabelText(/maximum price/i), "1500");
    await user.click(screen.getByRole("button", { name: /apply filters/i }));

    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith("/events/search", {
      params: expect.objectContaining({
        name: "indie",
        venue: "Mumbai",
        category: "Music",
        date_from: new Date("2027-01-01T00:00").toISOString(),
        date_to: new Date("2027-02-01T00:00").toISOString(),
        min_price: "500",
        max_price: "1500",
      }),
    }));
  });

  it("clears search filters and presents an empty-results state", async () => {
    const user = userEvent.setup();
    seedSession();
    mockEvents([], []);
    renderApp();

    expect(await screen.findByText(/no events match/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /reset filters/i }));
    expect(await screen.findByRole("heading", { name: /make moments\. not just plans\./i })).toBeInTheDocument();
  });

  it("displays a retryable event loading error", async () => {
    seedSession();
    vi.spyOn(apiClient, "get").mockRejectedValueOnce(new Error("network unavailable"));
    renderApp();

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load events/i);
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it.each([
    ["sold-out", { ...event, available_seats: 0 }],
    ["already-started", { ...event, starts_at: "2026-12-01T10:00:00Z" }],
  ])("disables booking for a %s event", async (_label, listedEvent) => {
    seedSession();
    mockEvents([listedEvent], [listedEvent]);
    renderApp();

    expect(await screen.findByRole("button", { name: /sold out|event started/i })).toBeDisabled();
  });

  it("opens a booking dialog, validates quantity, calculates an estimate, and books", async () => {
    const user = userEvent.setup();
    seedSession();
    mockEvents();
    vi.spyOn(apiClient, "post").mockResolvedValue({ data: { ...booking, available_seats: 16 } });
    renderApp();

    await user.click(await screen.findByRole("button", { name: /book now/i }));
    const dialog = screen.getByRole("dialog", { name: /book tickets/i });
    expect(within(dialog).getByText("Mumbai Indie Nights")).toBeInTheDocument();
    const quantity = within(dialog).getByLabelText(/ticket quantity/i);
    expect(quantity).toHaveAttribute("max", "18");
    await user.clear(quantity);
    await user.type(quantity, "19");
    expect(within(dialog).getByRole("button", { name: /confirm booking/i })).toBeDisabled();
    await user.clear(quantity);
    await user.type(quantity, "2");
    expect(within(dialog).getByText(/₹2,400\.00/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /confirm booking/i }));

    expect(apiClient.post).toHaveBeenCalledWith(`/events/${event.id}/book`, { tickets: 2 });
    expect(await screen.findByRole("status")).toHaveTextContent(/booking confirmed/i);
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it("prevents a duplicate booking submission while the request is pending", async () => {
    const user = userEvent.setup();
    let finishBooking;
    seedSession();
    mockEvents();
    vi.spyOn(apiClient, "post").mockImplementation(() => new Promise((resolve) => {
      finishBooking = resolve;
    }));
    renderApp();

    await user.click(await screen.findByRole("button", { name: /book now/i }));
    const confirm = screen.getByRole("button", { name: /confirm booking/i });
    await user.click(confirm);
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByRole("button", { name: /booking/i })).toBeDisabled());
    expect(apiClient.post).toHaveBeenCalledTimes(1);

    finishBooking({ data: { ...booking, available_seats: 16 } });
    expect(await screen.findByRole("status")).toHaveTextContent(/booking confirmed/i);
  });

  it("handles inventory conflict without claiming the booking succeeded", async () => {
    const user = userEvent.setup();
    seedSession();
    mockEvents();
    vi.spyOn(apiClient, "post").mockRejectedValue({
      response: { status: 409, data: { detail: "Not enough seats are available." } },
    });
    renderApp();

    await user.click(await screen.findByRole("button", { name: /book now/i }));
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/no.*seats|availability.*changed/i);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("renders booking history using historical prices and both booking statuses", async () => {
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [booking, { ...booking, id: "8db55abd-61df-4cd0-985e-f14a0dd5e23d", status: "cancelled", can_cancel: false }],
    });
    renderApp("/bookings");

    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/bookings/me");
    expect(screen.getAllByText("Mumbai Indie Nights")).toHaveLength(2);
    expect(screen.getAllByText(/₹1,100/)).toHaveLength(2);
    expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel booking/i })).toBeEnabled();
  });

  it("shows an empty booking state and no cancellation action when history is empty", async () => {
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [] });
    renderApp("/bookings");

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it("confirms cancellation, updates booking status, and handles a conflict", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [booking] });
    vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { ...booking, status: "cancelled", cancelled_at: "2026-12-12T12:00:00Z", can_cancel: false },
    });
    renderApp("/bookings");

    await user.click(await screen.findByRole("button", { name: /cancel booking/i }));
    const dialog = screen.getByRole("dialog", { name: /cancel booking/i });
    await user.click(within(dialog).getByRole("button", { name: /confirm cancellation/i }));
    expect(apiClient.post).toHaveBeenCalledWith(`/bookings/${booking.id}/cancel`);
    const card = screen.getByRole("article", { name: event.name });
    expect(within(card).getByText("Cancelled", { exact: true })).toBeInTheDocument();
  });

  it("reports a cancellation conflict without changing the booking to cancelled", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [booking] });
    vi.spyOn(apiClient, "post").mockRejectedValue({
      response: { status: 409, data: { detail: "The event has already started." } },
    });
    renderApp("/bookings");

    await user.click(await screen.findByRole("button", { name: /cancel booking/i }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: /confirm cancellation/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/event.*started|cannot.*cancel/i);
    expect(screen.getByRole("button", { name: /cancel booking/i })).toBeInTheDocument();
  });
});
