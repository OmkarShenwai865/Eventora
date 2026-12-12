import { Button } from "../../components/Button.jsx";
import { formatEventDate, formatInr } from "../../utils/formatters.js";

export function BookingCard({ booking, onCancel }) {
  const confirmed = booking.status === "confirmed";
  const eligible = confirmed && booking.can_cancel;

  return (
    <article aria-label={booking.event_name} className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="max-w-full break-words text-lg font-bold text-midnight">{booking.event_name}</h2>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${confirmed ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
              <span aria-hidden="true">{confirmed ? "✓" : "—"}</span>
              {confirmed ? "Confirmed" : "Cancelled"}
            </span>
          </div>
          <p className="mt-2 break-words text-sm text-secondary">{formatEventDate(booking.event_starts_at)}</p>
          <p className="mt-1 text-sm text-secondary">Booked {formatEventDate(booking.booked_at, { hour: undefined, minute: undefined })}</p>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:max-w-lg sm:grid-cols-3">
            <div>
              <dt className="text-xs text-secondary">Tickets</dt>
              <dd className="mt-0.5 font-semibold text-primary">{booking.tickets}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondary">Price per ticket</dt>
              <dd className="mt-0.5 font-semibold text-primary">{formatInr(booking.unit_price)}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondary">Total paid</dt>
              <dd className="mt-0.5 font-bold text-midnight">{formatInr(booking.total_price)}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs text-secondary">Booking reference</dt>
              <dd className="mt-0.5 break-all font-mono text-xs text-primary">{booking.id}</dd>
            </div>
          </dl>
          {booking.status === "cancelled" && booking.cancelled_at && (
            <p className="mt-4 text-xs text-secondary">Cancelled {formatEventDate(booking.cancelled_at)}</p>
          )}
        </div>
        {eligible && (
          <Button variant="secondary" onClick={() => onCancel(booking)} className="w-full shrink-0 text-red-700 hover:border-red-200 hover:bg-red-50 hover:text-red-800 sm:w-auto" aria-label={`Cancel booking for ${booking.event_name}`}>
            Cancel booking
          </Button>
        )}
        {confirmed && !booking.can_cancel && <p className="shrink-0 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">Cancellation unavailable</p>}
      </div>
    </article>
  );
}
