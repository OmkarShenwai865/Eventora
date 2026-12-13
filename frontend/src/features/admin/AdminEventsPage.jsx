import { useCallback, useEffect, useRef, useState } from "react";
import { adminEventApi } from "../../api/client.js";
import { Button } from "../../components/Button.jsx";
import { Feedback, LoadingState } from "../../components/Feedback.jsx";
import { Modal } from "../../components/Modal.jsx";
import { formatEventDate, formatInr, getApiErrorMessage } from "../../utils/formatters.js";
import { AddSeatsDialog } from "./AddSeatsDialog.jsx";
import { EventForm } from "./EventForm.jsx";

const blankFilters = { name: "", venue: "", category: "", date_from: "", date_to: "", min_price: "", max_price: "" };

function makeSearchParams(filters) {
  const params = {};
  for (const [key, rawValue] of Object.entries(filters)) {
    const value = rawValue.trim();
    if (!value) continue;
    if (key.startsWith("date_")) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) throw new Error("Enter valid date and time values.");
      params[key] = date.toISOString();
    } else if (key.endsWith("price")) {
      if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) throw new Error("Enter a valid nonnegative price with up to two decimals.");
      params[key] = value;
    } else {
      params[key] = value;
    }
  }
  if (params.date_from && params.date_to && params.date_from > params.date_to) throw new Error("The start date must be before the end date.");
  if (params.min_price && params.max_price && Number(params.min_price) > Number(params.max_price)) throw new Error("Minimum price must not exceed maximum price.");
  return params;
}

function StatCard({ label, value, hint }) {
  return (
    <article className="rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5">
      <p className="text-sm font-medium text-secondary">{label}</p>
      <p className="mt-2 text-2xl font-bold text-midnight">{value}</p>
      <p className="mt-1 text-xs text-secondary">{hint}</p>
    </article>
  );
}

function EventRow({ event, onEdit, onDelete, onAddSeats }) {
  const soldOut = event.available_seats === 0;
  return (
    <tr aria-label={`${event.event_code} ${event.name}`} className="border-t border-border align-top">
      <td className="px-4 py-4">
        <p className="font-mono text-xs font-semibold text-violet">{event.event_code}</p>
        <p className="mt-1 max-w-56 font-semibold text-midnight" title={event.name}>{event.name}</p>
        <p className="mt-1 text-xs text-secondary">{event.category}</p>
      </td>
      <td className="px-4 py-4 text-sm text-primary">
        <p>{event.venue}</p>
        <p className="mt-1 whitespace-nowrap text-xs text-secondary">{formatEventDate(event.starts_at)}</p>
      </td>
      <td className="whitespace-nowrap px-4 py-4 text-sm font-semibold text-midnight">{formatInr(event.ticket_price)}</td>
      <td className="px-4 py-4">
        <span className="font-semibold tabular-nums text-midnight">{event.available_seats}</span>
        <span className="ml-1 text-xs text-secondary">available</span>
        <span className={`mt-1 block w-fit rounded-full px-2 py-0.5 text-xs font-semibold ${soldOut ? "bg-red-50 text-red-700" : event.available_seats < 10 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
          {soldOut ? "Sold out" : event.available_seats < 10 ? "Low availability" : "Available"}
        </span>
      </td>
      <td className="px-4 py-4">
        <div className="flex min-w-36 flex-wrap gap-2">
          <Button variant="secondary" className="min-h-9 px-3 text-xs" aria-label={`Edit ${event.name}`} onClick={() => onEdit(event)}>Edit</Button>
          <Button variant="secondary" className="min-h-9 px-3 text-xs" aria-label={`Add seats to ${event.name}`} onClick={() => onAddSeats(event)}>Add Seats</Button>
          <Button variant="danger" className="min-h-9 px-3 text-xs" aria-label={`Delete ${event.name}`} onClick={() => onDelete(event)}>Delete</Button>
        </div>
      </td>
    </tr>
  );
}

export function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(blankFilters);
  const [applied, setApplied] = useState({});
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [modal, setModal] = useState(null);
  const requestSequence = useRef(0);

  const loadEvents = useCallback(async (params = {}) => {
    const requestId = ++requestSequence.current;
    setPending(true);
    setError("");
    try {
      const response = Object.keys(params).length ? await adminEventApi.search(params) : await adminEventApi.list();
      if (requestId === requestSequence.current) setEvents(Array.isArray(response.data) ? response.data : []);
    } catch (requestError) {
      if (requestId === requestSequence.current) setError(getApiErrorMessage(requestError, "We could not load upcoming Events right now."));
    } finally {
      if (requestId === requestSequence.current) setPending(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(applied);
    return () => { requestSequence.current += 1; };
  }, [applied, loadEvents]);

  async function refreshWithMessage(message) {
    setModal(null);
    setFeedback({ kind: "success", message });
    await loadEvents(applied);
  }

  async function saveEvent(payload) {
    if (modal.kind === "edit") await adminEventApi.update(modal.event.id, payload);
    else await adminEventApi.create(payload);
    await refreshWithMessage(modal.kind === "edit" ? "Event updated successfully." : "Event created successfully.");
  }

  async function deleteEvent() {
    try {
      await adminEventApi.remove(modal.event.id);
      const deletedName = modal.event.name;
      setModal(null);
      setFeedback({ kind: "success", message: `Event deleted: ${deletedName}.` });
      await loadEvents(applied);
    } catch (requestError) {
      setModal(null);
      setFeedback({ kind: "error", message: getApiErrorMessage(requestError, "This Event could not be deleted. Refresh the list and try again.") });
    }
  }

  async function addSeats(quantity) {
    const { data: updatedEvent } = await adminEventApi.addSeats(modal.event.id, quantity);
    setEvents((current) => current.map((item) => item.id === updatedEvent.id ? updatedEvent : item));
    setModal(null);
    setFeedback({ kind: "success", message: `${quantity} seats added. Availability is now ${updatedEvent.available_seats}.` });
  }

  function submitSearch(formEvent) {
    formEvent.preventDefault();
    try {
      setApplied(makeSearchParams(filters));
      setFilterError("");
      setFeedback(null);
    } catch (validationError) {
      setFilterError(validationError.message);
    }
  }

  function resetSearch() {
    setFilters(blankFilters);
    setApplied({});
    setFilterError("");
  }

  const soldOutCount = events.filter(({ available_seats: seats }) => seats === 0).length;
  const totalAvailable = events.reduce((sum, { available_seats: seats }) => sum + seats, 0);

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet">Eventora / Administration</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-midnight">Event management</h1>
          <p className="mt-2 max-w-2xl text-sm text-secondary">Manage upcoming Events, update details, and maintain ticket availability.</p>
        </div>
        <Button className="shrink-0" onClick={() => setModal({ kind: "create" })}>Create Event</Button>
      </div>

      {!pending && !error && (
        <section aria-label="Upcoming Event summary" className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Upcoming Events" value={events.length} hint="In the loaded collection" />
          <StatCard label="Available seats" value={totalAvailable.toLocaleString("en-IN")} hint="Across loaded upcoming Events" />
          <StatCard label="Sold-out Events" value={soldOutCount} hint="In the loaded collection" />
        </section>
      )}

      <section className="space-y-4" aria-labelledby="upcoming-events-heading">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 id="upcoming-events-heading" className="text-xl font-bold text-midnight">Upcoming Events</h2>
            <p className="mt-1 text-sm text-secondary">The API returns upcoming Events only; past Events are not included here.</p>
          </div>
        </div>

        <form role="search" aria-label="Search upcoming Events" onSubmit={submitSearch} className="grid gap-3 rounded-2xl border border-border bg-white p-4 shadow-sm sm:grid-cols-[minmax(12rem,1fr)_auto_auto]">
          <label className="sr-only" htmlFor="admin-search-name">Search upcoming Events</label>
          <input id="admin-search-name" aria-label="Search upcoming Events" type="search" placeholder="Search by name" value={filters.name} onChange={(event) => setFilters((current) => ({ ...current, name: event.target.value }))} className="filter-input" />
          <Button type="submit">Search</Button>
          <Button variant="secondary" onClick={resetSearch}>Clear filters</Button>
          <details className="sm:col-span-3">
            <summary className="w-fit cursor-pointer rounded-lg py-1 text-sm font-semibold text-violet focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet">Advanced filters</summary>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[["venue", "Venue", "text"], ["category", "Category", "text"], ["date_from", "Date from", "datetime-local"], ["date_to", "Date to", "datetime-local"], ["min_price", "Minimum price", "number"], ["max_price", "Maximum price", "number"]].map(([key, label, type]) => (
                <label key={key} className="grid gap-1.5 text-sm font-semibold text-midnight" htmlFor={`admin-filter-${key}`}>
                  {label}
                  <input id={`admin-filter-${key}`} type={type} min={type === "number" ? "0" : undefined} step={type === "number" ? "0.01" : undefined} value={filters[key]} onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.value }))} className="filter-input" />
                </label>
              ))}
            </div>
          </details>
          {filterError && <div className="sm:col-span-3"><Feedback>{filterError}</Feedback></div>}
        </form>
        {feedback && <Feedback kind={feedback.kind}>{feedback.message}</Feedback>}

        {pending ? <LoadingState label="Loading upcoming Events" /> : error ? (
          <div className="rounded-2xl border border-border bg-white p-8 text-center shadow-sm">
            <Feedback>{error}</Feedback>
            <Button className="mt-4" onClick={() => loadEvents(applied)}>Try again</Button>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white px-5 py-12 text-center">
            <h3 className="text-lg font-bold text-midnight">No upcoming Events</h3>
            <p className="mt-2 text-sm text-secondary">Create an Event or clear filters to see upcoming results.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left">
                <caption className="sr-only">Upcoming Events available for administration</caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-secondary">
                  <tr>
                    <th scope="col" className="px-4 py-3">Event</th>
                    <th scope="col" className="px-4 py-3">Venue and date</th>
                    <th scope="col" className="px-4 py-3">Ticket price</th>
                    <th scope="col" className="px-4 py-3">Availability</th>
                    <th scope="col" className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>{events.map((event) => <EventRow key={event.id} event={event} onEdit={(selected) => setModal({ kind: "edit", event: selected })} onDelete={(selected) => setModal({ kind: "delete", event: selected })} onAddSeats={(selected) => setModal({ kind: "seats", event: selected })} />)}</tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {(modal?.kind === "create" || modal?.kind === "edit") && <EventForm event={modal.event} onClose={() => setModal(null)} onSave={saveEvent} />}
      {modal?.kind === "delete" && (
        <DeleteEventDialog event={modal.event} onClose={() => setModal(null)} onConfirm={deleteEvent} />
      )}
      {modal?.kind === "seats" && (
        <AddSeatsDialog event={modal.event} onClose={() => setModal(null)} onAdd={addSeats} />
      )}
    </div>
  );
}

function DeleteEventDialog({ event, onClose, onConfirm }) {
  const [pending, setPending] = useState(false);
  async function confirm() {
    setPending(true);
    await onConfirm();
    setPending(false);
  }
  return (
    <Modal title="Delete Event" description="This action cannot be undone. Events with booking history cannot be deleted." onClose={pending ? () => {} : onClose}>
      <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-900">Delete <span className="font-bold">{event.name}</span> ({event.event_code})?</p>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={pending}>Keep Event</Button>
        <Button variant="danger" onClick={confirm} disabled={pending}>{pending ? "Deleting…" : "Delete Event"}</Button>
      </div>
    </Modal>
  );
}
