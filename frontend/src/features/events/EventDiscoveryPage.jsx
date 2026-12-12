import { useCallback, useEffect, useRef, useState } from "react";
import { eventApi } from "../../api/client.js";
import { Button } from "../../components/Button.jsx";
import { Feedback, LoadingState } from "../../components/Feedback.jsx";
import { EventCard } from "./EventCard.jsx";
import { BookingDialog } from "./BookingDialog.jsx";
import { getApiErrorMessage } from "../../utils/formatters.js";

const emptyFilters = {
  name: "",
  venue: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
};

function serializeFilters(filters) {
  const params = {};
  for (const [key, rawValue] of Object.entries(filters)) {
    const value = rawValue.trim();
    if (!value) continue;
    if (key === "date_from" || key === "date_to") {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) throw new Error("Enter valid date and time values.");
      params[key] = date.toISOString();
    } else {
      params[key] = value;
    }
  }
  if (params.date_from && params.date_to && params.date_from > params.date_to) {
    throw new Error("The start date must be before the end date.");
  }
  const priceToMinorUnits = (value) => {
    if (!/^\d+(?:\.\d{1,2})?$/.test(value)) throw new Error("Enter a valid nonnegative price with up to two decimal places.");
    const [whole, fraction = ""] = value.split(".");
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  };
  const minimumPrice = params.min_price ? priceToMinorUnits(params.min_price) : null;
  const maximumPrice = params.max_price ? priceToMinorUnits(params.max_price) : null;
  if (minimumPrice !== null && maximumPrice !== null && minimumPrice > maximumPrice) {
    throw new Error("The minimum price must not exceed the maximum price.");
  }
  return params;
}

export function EventDiscoveryPage() {
  const [filters, setFilters] = useState(emptyFilters);
  const [applied, setApplied] = useState({});
  const [events, setEvents] = useState([]);
  const [knownCategories, setKnownCategories] = useState([]);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const requestSequence = useRef(0);

  const loadEvents = useCallback(async (params = {}) => {
    const currentRequest = ++requestSequence.current;
    setPending(true);
    setError("");
    try {
      const response = Object.keys(params).length
        ? await eventApi.search(params)
        : await eventApi.list();
      if (currentRequest === requestSequence.current) {
        const nextEvents = Array.isArray(response.data) ? response.data : [];
        setEvents(nextEvents);
        setSelectedEvent((current) => {
          if (!current) return current;
          return nextEvents.find(({ id }) => id === current.id) ?? current;
        });
        setKnownCategories((current) => [...new Set([...current, ...nextEvents.map(({ category }) => category)])].sort());
      }
    } catch (requestError) {
      if (currentRequest === requestSequence.current) {
        setError(getApiErrorMessage(requestError, "We could not load events right now."));
      }
    } finally {
      if (currentRequest === requestSequence.current) setPending(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(applied);
    return () => { requestSequence.current += 1; };
  }, [applied, loadEvents]);

  const categories = knownCategories;

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function applyFilters(event) {
    event.preventDefault();
    try {
      const params = serializeFilters(filters);
      setFilterError("");
      setFeedback(null);
      setApplied(params);
    } catch (validationError) {
      setFilterError(validationError.message);
    }
  }

  function resetFilters() {
    setFilters(emptyFilters);
    setFilterError("");
    setApplied({});
  }

  function selectCategory(category) {
    const nextFilters = { ...filters, category };
    setFilters(nextFilters);
    try {
      setFilterError("");
      setApplied(serializeFilters(nextFilters));
    } catch (validationError) {
      setFilterError(validationError.message);
    }
  }

  async function handleBooked(booking) {
    if (booking?.available_seats !== undefined) {
      setEvents((current) => current.map((item) => item.id === booking.event_id
        ? { ...item, available_seats: booking.available_seats }
        : item));
    }
    setSelectedEvent(null);
    setFeedback({ kind: "success", message: "Booking confirmed. Your tickets are ready in My Bookings." });
    await loadEvents(applied);
  }

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-midnight via-midnight to-violet px-5 py-10 text-white shadow-xl shadow-midnight/10 sm:px-9 sm:py-12 lg:px-12 lg:py-14">
        <div aria-hidden="true" className="absolute -right-10 -top-24 -z-10 size-72 rounded-full border border-white/15 sm:right-10" />
        <div aria-hidden="true" className="absolute -right-2 -top-16 -z-10 size-56 rounded-full border border-white/15" />
        <div className="absolute -bottom-28 right-1/4 -z-10 size-60 rounded-full bg-violet/30 blur-3xl" aria-hidden="true" />
        <div className="relative max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-200">Find your next experience</p>
          <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">Make moments. Not just plans.</h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Discover live music, ideas, and experiences worth sharing. Your next favorite memory is out there.</p>
          <form className="mt-7 grid gap-3 rounded-2xl bg-white p-2 shadow-xl sm:grid-cols-[1fr_auto]" onSubmit={applyFilters} role="search">
            <label htmlFor="event-search" className="sr-only">Search events</label>
            <input
              id="event-search"
              type="search"
              value={filters.name}
              onChange={(event) => updateFilter("name", event.target.value)}
              placeholder="Search by event name…"
              className="min-h-12 min-w-0 rounded-xl px-4 text-sm text-primary outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-violet/30"
            />
            <Button type="submit" className="min-h-12 px-6">Search events</Button>
          </form>
        </div>
      </section>

      <section aria-labelledby="discovery-heading" className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet">Your next story</p>
            <h2 id="discovery-heading" className="mt-1 text-2xl font-bold text-midnight">Explore events</h2>
            {!pending && <p className="mt-1 text-sm text-secondary">{events.length} {events.length === 1 ? "experience" : "experiences"} to explore</p>}
          </div>
          <Button variant="secondary" aria-expanded={advancedOpen} aria-controls="advanced-filters" onClick={() => setAdvancedOpen((open) => !open)}>
            {advancedOpen ? "Hide" : "Advanced filters"}
          </Button>
        </div>

        {categories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Event categories">
            <button type="button" aria-pressed={!filters.category} onClick={() => selectCategory("")} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${!filters.category ? "border-violet bg-violet text-white" : "border-border bg-white text-secondary hover:border-violet hover:text-violet"}`}>All events</button>
            {categories.map((category) => (
              <button key={category} type="button" aria-pressed={filters.category === category} onClick={() => selectCategory(category)} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${filters.category === category ? "border-violet bg-violet text-white" : "border-border bg-white text-secondary hover:border-violet hover:text-violet"}`}>
                {category}
              </button>
            ))}
          </div>
        )}

        {advancedOpen && (
          <form id="advanced-filters" onSubmit={applyFilters} className="grid gap-4 rounded-2xl border border-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3 lg:p-5">
            <label className="grid gap-2 text-sm font-semibold text-midnight" htmlFor="filter-venue">Venue
              <input id="filter-venue" value={filters.venue} onChange={(event) => updateFilter("venue", event.target.value)} className="filter-input" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-midnight" htmlFor="filter-category">Category
              <select id="filter-category" value={filters.category} onChange={(event) => updateFilter("category", event.target.value)} className="filter-input">
                <option value="">All categories</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-midnight" htmlFor="filter-date-from">Date from
              <input id="filter-date-from" type="datetime-local" value={filters.date_from} onChange={(event) => updateFilter("date_from", event.target.value)} className="filter-input" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-midnight" htmlFor="filter-date-to">Date to
              <input id="filter-date-to" type="datetime-local" value={filters.date_to} onChange={(event) => updateFilter("date_to", event.target.value)} className="filter-input" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-midnight" htmlFor="filter-min-price">Minimum price
              <input id="filter-min-price" type="number" min="0" step="0.01" value={filters.min_price} onChange={(event) => updateFilter("min_price", event.target.value)} className="filter-input" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-midnight" htmlFor="filter-max-price">Maximum price
              <input id="filter-max-price" type="number" min="0" step="0.01" value={filters.max_price} onChange={(event) => updateFilter("max_price", event.target.value)} className="filter-input" />
            </label>
            {filterError && <p className="text-sm text-red-700 sm:col-span-2 lg:col-span-3" role="alert">{filterError}</p>}
            <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-3">
              <Button type="submit">Apply filters</Button>
              <Button variant="secondary" onClick={resetFilters}>Reset filters</Button>
            </div>
          </form>
        )}

        {feedback && <Feedback kind={feedback.kind}>{feedback.message}</Feedback>}
        {pending ? <LoadingState label="Loading upcoming events" /> : error ? (
          <div className="rounded-2xl border border-red-100 bg-white p-8 text-center">
            <Feedback className="mx-auto max-w-xl">{error}</Feedback>
            <Button className="mt-5" onClick={() => loadEvents(applied)}>Try again</Button>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white px-5 py-14 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-soft-violet text-2xl text-violet" aria-hidden="true">✧</span>
            <h3 className="mt-4 text-lg font-bold text-midnight">No events match your search</h3>
            <p className="mt-2 text-sm text-secondary">Try another keyword or clear the filters to see more experiences.</p>
            <Button variant="secondary" className="mt-5" onClick={resetFilters}>Reset filters</Button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => <EventCard key={event.id} event={event} onBook={setSelectedEvent} />)}
          </div>
        )}
      </section>

      {selectedEvent && <BookingDialog event={selectedEvent} onClose={() => setSelectedEvent(null)} onBooked={handleBooked} onInventoryConflict={() => loadEvents(applied)} />}
    </div>
  );
}
