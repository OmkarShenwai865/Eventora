import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import App from "../../App.jsx";
import { apiClient } from "../../api/client.js";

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

function seedSession(user = { ...customer, is_staff: true }) {
  sessionStorage.setItem(
    "eventora.auth",
    JSON.stringify({ access: "test-access", refresh: "test-refresh", user }),
  );
}

function renderAdmin(user) {
  if (user) seedSession(user);
  return render(
    <MemoryRouter initialEntries={["/admin/events"]}>
      <App />
    </MemoryRouter>,
  );
}

function mockCollection(data = [event]) {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data });
}

async function openCreateForm(user) {
  renderAdmin();
  await user.click(await screen.findByRole("button", { name: /create event/i }));
  return screen.getByRole("dialog", { name: /create event/i });
}

async function fillEventForm(dialog, user, overrides = {}) {
  const fields = {
    "Event code": event.event_code,
    Name: event.name,
    Venue: event.venue,
    Category: event.category,
    "Starts at": "2027-01-15T19:30",
    "Ticket price": "1200.00",
    "Available seats": "18",
    ...overrides,
  };
  for (const [label, value] of Object.entries(fields)) {
    await user.clear(within(dialog).getByLabelText(new RegExp(label, "i")));
    await user.type(within(dialog).getByLabelText(new RegExp(label, "i")), value);
  }
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  sessionStorage.clear();
});

describe("Phase 6 administrator Event management", () => {
  it("redirects anonymous users to login", async () => {
    renderAdmin();

    expect(await screen.findByRole("heading", { name: /welcome back/i })).toBeInTheDocument();
  });

  it("keeps regular users out of the staff dashboard and hides Admin navigation", async () => {
    seedSession(customer);
    mockCollection();
    render(
      <MemoryRouter initialEntries={["/admin/events"]}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: /make moments\. not just plans\./i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /admin/i })).not.toBeInTheDocument();
  });

  it("shows staff the upcoming Event management collection and its Event data", async () => {
    seedSession();
    mockCollection();
    renderAdmin();

    expect(await screen.findByRole("heading", { name: /event management/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Upcoming Events" })).toBeInTheDocument();
    const row = screen.getByRole("row", { name: /evt-mum-music.*mumbai indie nights/i });
    expect(within(row).getByText("Music")).toBeInTheDocument();
    expect(within(row).getByText("NCPA, Mumbai")).toBeInTheDocument();
    expect(within(row).getByText(/₹1,200/)).toBeInTheDocument();
    expect(within(row).getByText("18")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/events");
  });

  it("offers staff navigation back to customer discovery and bookings", async () => {
    const user = userEvent.setup();
    seedSession();
    mockCollection();
    renderAdmin();

    expect(await screen.findByRole("link", { name: /explore events/i })).toHaveAttribute("href", "/events");
    expect(screen.getByRole("link", { name: /my bookings/i })).toHaveAttribute("href", "/bookings");
    await user.click(screen.getByRole("link", { name: /explore events/i }));
    expect(await screen.findByRole("heading", { name: /make moments\. not just plans\./i })).toBeInTheDocument();
  });

  it("handles a backend forbidden response without implying staff access", async () => {
    seedSession();
    vi.spyOn(apiClient, "get").mockRejectedValue({
      response: { status: 403, data: { detail: "You do not have permission to perform this action." } },
    });
    renderAdmin();

    expect(await screen.findByRole("alert")).toHaveTextContent(/permission|staff|administrator/i);
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });

  it("shows a useful empty state for an empty upcoming Event collection", async () => {
    seedSession();
    mockCollection([]);
    renderAdmin();

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /create event/i })).toBeEnabled();
  });

  it("finds Events with management search and handles collection failures", async () => {
    const user = userEvent.setup();
    seedSession();
    mockCollection([event]);
    renderAdmin();

    const search = await screen.findByRole("searchbox", { name: /search upcoming events/i });
    await user.type(search, "Mumbai");
    await user.click(screen.getByRole("button", { name: /search/i }));
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith("/events/search", {
      params: { name: "Mumbai" },
    }));

    cleanup();
    vi.restoreAllMocks();
    seedSession();
    vi.spyOn(apiClient, "get").mockRejectedValue(new Error("network unavailable"));
    renderAdmin();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load|try again/i);
  });

  it("marks sold-out Events and exposes management actions", async () => {
    seedSession();
    mockCollection([{ ...event, available_seats: 0 }]);
    renderAdmin();

    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    expect(within(row).getByText(/sold out/i)).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: /edit/i })).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: /delete/i })).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: /add seats/i })).toBeInTheDocument();
  });

  it("validates required Event fields and positive whole-number inventory", async () => {
    const user = userEvent.setup();
    seedSession();
    mockCollection();
    vi.spyOn(apiClient, "post");
    const dialog = await openCreateForm(user);

    await user.click(within(dialog).getByRole("button", { name: /save event/i }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/required/i);
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it.each([
    ["negative price", { "Ticket price": "-0.01" }],
    ["negative seats", { "Available seats": "-1" }],
    ["fractional seats", { "Available seats": "1.5" }],
  ])("rejects %s before creating an Event", async (_caseName, invalidFields) => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    const post = vi.spyOn(apiClient, "post");
    const dialog = await openCreateForm(user);
    await fillEventForm(dialog, user, invalidFields);
    await user.click(within(dialog).getByRole("button", { name: /save event/i }));

    expect(post).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("alert")).toBeInTheDocument();
  });

  it("creates an Event with the complete supported payload and refreshes the collection", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: event });
    renderAdmin();
    const dialog = await openCreateFormFromRendered(user);
    await fillEventForm(dialog, user);
    await user.click(within(dialog).getByRole("button", { name: /save event/i }));

    await waitFor(() => expect(post).toHaveBeenCalledWith("/events", {
      event_code: event.event_code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: new Date("2027-01-15T19:30").toISOString(),
      ticket_price: "1200.00",
      available_seats: 18,
    }));
    expect(await screen.findByRole("status")).toHaveTextContent(/event created/i);
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it("prevents duplicate Event creation and maps duplicate-code field errors", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    let resolveCreate;
    const post = vi.spyOn(apiClient, "post").mockImplementation(() => new Promise((resolve) => { resolveCreate = resolve; }));
    const dialog = await openCreateForm(user);
    await fillEventForm(dialog, user);
    const save = within(dialog).getByRole("button", { name: /save event/i });
    await user.click(save);
    await waitFor(() => expect(save).toBeDisabled());
    expect(post).toHaveBeenCalledTimes(1);
    resolveCreate({ data: event });
    expect(await screen.findByRole("status")).toBeInTheDocument();

    cleanup();
    vi.restoreAllMocks();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    vi.spyOn(apiClient, "post").mockRejectedValue({
      response: { status: 400, data: { event_code: ["An event with this code already exists."] } },
    });
    const duplicateDialog = await openCreateForm(user);
    await fillEventForm(duplicateDialog, user);
    await user.click(within(duplicateDialog).getByRole("button", { name: /save event/i }));
    expect(await within(duplicateDialog).findByRole("alert")).toHaveTextContent(/event.*code|already exists/i);
  });

  it("opens edit with current values and sends a complete PUT with absolute inventory", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    const put = vi.spyOn(apiClient, "put").mockResolvedValue({ data: { ...event, name: "Updated Indie Nights" } });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /edit/i }));
    const dialog = screen.getByRole("dialog", { name: /edit event/i });
    expect(within(dialog).getByLabelText(/event code/i)).toHaveValue(event.event_code);
    expect(within(dialog).getByLabelText(/available seats/i)).toHaveValue(18);
    await user.clear(within(dialog).getByLabelText(/^name$/i));
    await user.type(within(dialog).getByLabelText(/^name$/i), "Updated Indie Nights");
    await user.click(within(dialog).getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(put).toHaveBeenCalledWith(`/events/${event.id}`, {
      event_code: event.event_code,
      name: "Updated Indie Nights",
      venue: event.venue,
      category: event.category,
      starts_at: new Date(event.starts_at).toISOString(),
      ticket_price: event.ticket_price,
      available_seats: 18,
    }));
  });

  it("keeps an Event intact when edit validation or the backend update fails", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    vi.spyOn(apiClient, "put").mockRejectedValue({
      response: { status: 400, data: { event_code: ["An event with this code already exists."] } },
    });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /edit/i }));
    const dialog = screen.getByRole("dialog", { name: /edit event/i });
    await user.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/event.*code|already exists/i);
    expect(screen.getByRole("row", { name: /mumbai indie nights/i })).toBeInTheDocument();
  });

  it("reports an Event that disappeared before the full update", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    vi.spyOn(apiClient, "put").mockRejectedValue({
      response: { status: 404, data: { detail: "Event not found." } },
    });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /edit/i }));
    const dialog = screen.getByRole("dialog", { name: /edit event/i });
    await user.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/not found|no longer exists/i);
  });

  it("requires explicit delete confirmation and preserves an Event after a booking-history conflict", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    const remove = vi.spyOn(apiClient, "delete").mockRejectedValue({
      response: { status: 409, data: { detail: "Events with booking history cannot be deleted." } },
    });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /delete/i }));
    const dialog = screen.getByRole("dialog", { name: /delete event/i });
    expect(within(dialog).getByText(event.name)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /keep event|cancel/i }));
    expect(remove).not.toHaveBeenCalled();

    await user.click(within(row).getByRole("button", { name: /delete/i }));
    await user.click(within(screen.getByRole("dialog", { name: /delete event/i })).getByRole("button", { name: /delete event/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/booking history|cannot be deleted/i);
    expect(screen.getByRole("row", { name: /mumbai indie nights/i })).toBeInTheDocument();
  });

  it("deletes an Event after confirmation and removes it from the collection", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    const remove = vi.spyOn(apiClient, "delete").mockResolvedValue({ status: 204 });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /delete/i }));
    await user.click(within(screen.getByRole("dialog", { name: /delete event/i })).getByRole("button", { name: /delete event/i }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith(`/events/${event.id}`));
    expect(await screen.findByRole("status")).toHaveTextContent(/event deleted/i);
  });

  it("reports when an Event disappears before confirmed deletion", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    vi.spyOn(apiClient, "delete").mockRejectedValue({
      response: { status: 404, data: { detail: "Event not found." } },
    });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /delete/i }));
    await user.click(within(screen.getByRole("dialog", { name: /delete event/i })).getByRole("button", { name: /delete event/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/not found|no longer exists/i);
    expect(screen.getByRole("row", { name: /mumbai indie nights/i })).toBeInTheDocument();
  });

  it("validates positive whole-number seat additions and sends only the seats field", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [{ ...event, available_seats: 0 }] });
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: { ...event, available_seats: 50 } });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /add seats/i }));
    const dialog = screen.getByRole("dialog", { name: /add seats/i });
    expect(within(dialog).getByText(/0 available/i)).toBeInTheDocument();
    const seats = within(dialog).getByLabelText(/seats to add/i);
    await user.type(seats, "0");
    expect(within(dialog).getByRole("button", { name: /add seats/i })).toBeDisabled();
    await user.clear(seats);
    await user.type(seats, "50");
    await user.click(within(dialog).getByRole("button", { name: /add seats/i }));

    await waitFor(() => expect(post).toHaveBeenCalledWith(`/events/${event.id}/add-seats`, { seats: 50 }));
    expect(await screen.findByRole("status")).toHaveTextContent(/50|seat/i);
  });

  it.each(["-1", "1.5", "999999999999999999999999999999999999"]) (
    "does not submit invalid or out-of-range seat addition %s",
    async (invalidValue) => {
      const user = userEvent.setup();
      seedSession();
      vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
      const post = vi.spyOn(apiClient, "post");
      renderAdmin();
      const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
      await user.click(within(row).getByRole("button", { name: /add seats/i }));
      const dialog = screen.getByRole("dialog", { name: /add seats/i });
      const seats = within(dialog).getByLabelText(/seats to add/i);
      await user.type(seats, invalidValue);
      await user.click(within(dialog).getByRole("button", { name: /add seats/i }));
      expect(post).not.toHaveBeenCalled();
      expect(within(dialog).getByRole("alert")).toBeInTheDocument();
    },
  );

  it("does not submit exponent-form seat input", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    const post = vi.spyOn(apiClient, "post");
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /add seats/i }));
    const dialog = screen.getByRole("dialog", { name: /add seats/i });
    const seats = within(dialog).getByLabelText(/seats to add/i);
    await user.type(seats, "1e3");
    await user.click(within(dialog).getByRole("button", { name: /add seats/i }));
    expect(post).not.toHaveBeenCalled();
  });

  it("uses the backend availability and reports inventory overflow conflicts", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    vi.spyOn(apiClient, "post").mockRejectedValue({
      response: { status: 409, data: { detail: "The resulting availability exceeds the supported limit." } },
    });
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /add seats/i }));
    const dialog = screen.getByRole("dialog", { name: /add seats/i });
    await user.type(within(dialog).getByLabelText(/seats to add/i), "50");
    await user.click(within(dialog).getByRole("button", { name: /add seats/i }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/limit|availability|inventory/i);
    expect(screen.getByRole("row", { name: /mumbai indie nights/i })).toBeInTheDocument();
  });

  it("prevents duplicate seat additions while the request is pending", async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [event] });
    let finishAdd;
    const post = vi.spyOn(apiClient, "post").mockImplementation(() => new Promise((resolve) => { finishAdd = resolve; }));
    renderAdmin();
    const row = await screen.findByRole("row", { name: /mumbai indie nights/i });
    await user.click(within(row).getByRole("button", { name: /add seats/i }));
    const dialog = screen.getByRole("dialog", { name: /add seats/i });
    await user.type(within(dialog).getByLabelText(/seats to add/i), "5");
    const add = within(dialog).getByRole("button", { name: /add seats/i });
    await user.click(add);
    await waitFor(() => expect(add).toBeDisabled());
    expect(post).toHaveBeenCalledTimes(1);
    finishAdd({ data: { ...event, available_seats: 23 } });
    expect(await screen.findByRole("status")).toBeInTheDocument();
  });
});

async function openCreateFormFromRendered(user) {
  await user.click(await screen.findByRole("button", { name: /create event/i }));
  return screen.getByRole("dialog", { name: /create event/i });
}
