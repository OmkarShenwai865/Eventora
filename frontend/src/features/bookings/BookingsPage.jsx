import { useCallback, useEffect, useRef, useState } from "react";
import { bookingApi } from "../../api/client.js";
import { Button } from "../../components/Button.jsx";
import { Feedback, LoadingState } from "../../components/Feedback.jsx";
import { CancellationDialog } from "./CancellationDialog.jsx";
import { BookingCard } from "./BookingCard.jsx";
import { getApiErrorMessage } from "../../utils/formatters.js";

export function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const requestSequence = useRef(0);

  const loadBookings = useCallback(async () => {
    const currentRequest = ++requestSequence.current;
    setPending(true);
    setError("");
    try {
      const { data } = await bookingApi.mine();
      if (currentRequest === requestSequence.current) setBookings(Array.isArray(data) ? data : []);
    } catch (requestError) {
      if (currentRequest === requestSequence.current) {
        setError(getApiErrorMessage(requestError, "We couldn’t load your bookings right now."));
      }
    } finally {
      if (currentRequest === requestSequence.current) setPending(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
    return () => { requestSequence.current += 1; };
  }, [loadBookings]);

  function handleCancelled(updatedBooking) {
    setBookings((current) => current.map((booking) => booking.id === updatedBooking.id ? updatedBooking : booking));
    setSelectedBooking(null);
    setFeedback({ kind: "success", message: "Booking cancelled. Your ticket history has been updated." });
  }

  async function refreshAfterConflict() {
    setFeedback({ kind: "warning", message: "Booking eligibility changed. We’ve refreshed your booking details." });
    await loadBookings();
  }

  return (
    <section className="space-y-6" aria-labelledby="bookings-heading">
      <header className="rounded-3xl bg-white px-5 py-7 shadow-sm sm:px-8 sm:py-9">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet">Your experiences</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 id="bookings-heading" className="text-2xl font-bold text-midnight sm:text-3xl">My Bookings</h1>
            <p className="mt-2 text-sm text-secondary">Your tickets and the memories still ahead.</p>
          </div>
          {!pending && !error && <span className="rounded-full bg-soft-violet px-3 py-1.5 text-sm font-semibold text-violet">{bookings.length} {bookings.length === 1 ? "booking" : "bookings"}</span>}
        </div>
      </header>

      {feedback && <Feedback kind={feedback.kind}>{feedback.message}</Feedback>}
      {pending ? <LoadingState label="Loading your bookings" /> : error ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <Feedback className="mx-auto max-w-xl">{error}</Feedback>
          <Button className="mt-5" onClick={loadBookings}>Try again</Button>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-white px-5 py-14 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-soft-violet text-2xl text-violet" aria-hidden="true">✧</span>
          <h2 className="mt-4 text-lg font-bold text-midnight">No bookings yet</h2>
          <p className="mt-2 text-sm text-secondary">When you book an event, your tickets will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {bookings.map((booking) => <BookingCard key={booking.id} booking={booking} onCancel={setSelectedBooking} />)}
        </div>
      )}

      {selectedBooking && (
        <CancellationDialog
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onCancelled={handleCancelled}
          onConflict={refreshAfterConflict}
        />
      )}
    </section>
  );
}
