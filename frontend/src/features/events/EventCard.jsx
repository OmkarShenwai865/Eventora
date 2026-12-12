import { Button } from "../../components/Button.jsx";
import { EventArtwork } from "../../components/EventArtwork.jsx";
import { formatEventDate, formatInr, eventHasStarted } from "../../utils/formatters.js";

export function EventCard({ event, onBook }) {
  const started = eventHasStarted(event.starts_at);
  const soldOut = event.available_seats === 0;
  const availability = soldOut
    ? { label: "Sold out", className: "bg-red-50 text-red-700" }
    : event.available_seats <= 10
      ? { label: "Filling fast", className: "bg-amber-50 text-amber-800" }
      : { label: "Available", className: "bg-emerald-50 text-emerald-800" };

  return (
    <article aria-label={event.name} className="group overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-midnight/8">
      <EventArtwork category={event.category} />
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-soft-violet px-3 py-1 text-xs font-bold text-violet">{event.category}</span>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${availability.className}`}>{availability.label}</span>
        </div>
        <h2 className="mt-4 line-clamp-2 min-h-14 text-lg font-bold leading-7 text-midnight">{event.name}</h2>
        <p className="mt-2 text-sm font-medium text-secondary">{formatEventDate(event.starts_at)}</p>
        <p className="mt-1 truncate text-sm text-secondary" title={event.venue}>{event.venue}</p>
        <div className="mt-5 flex items-end justify-between gap-3 border-t border-border pt-4">
          <div>
            <p className="text-xs text-secondary">Tickets from</p>
            <p className="mt-0.5 text-lg font-bold text-midnight">{formatInr(event.ticket_price)}</p>
          </div>
          <p aria-label={`${event.available_seats} ${event.available_seats === 1 ? "seat" : "seats"}`} className="text-right text-xs font-semibold text-secondary">
            <span className="block text-base font-bold text-primary">{event.available_seats}</span>
            {event.available_seats === 1 ? "seat" : "seats"}
          </p>
        </div>
        <Button
          className="mt-5 w-full"
          disabled={soldOut || started}
          onClick={() => onBook(event)}
          aria-label={soldOut ? "Sold out" : started ? "Event started" : `Book now for ${event.name}`}
        >
          {soldOut ? "Sold out" : started ? "Event started" : "Book Now"}
        </Button>
      </div>
    </article>
  );
}
