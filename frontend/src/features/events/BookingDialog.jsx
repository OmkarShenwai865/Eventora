import { useState } from "react";
import { eventApi } from "../../api/client.js";
import { Button } from "../../components/Button.jsx";
import { Feedback } from "../../components/Feedback.jsx";
import { Modal } from "../../components/Modal.jsx";
import { formatEventDate, formatInr, getApiErrorMessage, multiplyMoney } from "../../utils/formatters.js";

export function BookingDialog({ event, onClose, onBooked, onInventoryConflict }) {
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const amount = Number(quantity);
  const validQuantity = /^\d+$/.test(quantity) && Number.isSafeInteger(amount) && amount > 0 && amount <= event.available_seats;

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    if (!validQuantity || pending) return;
    setError("");
    setPending(true);
    try {
      const { data } = await eventApi.book(event.id, amount);
      onBooked(data);
    } catch (requestError) {
      const message = getApiErrorMessage(requestError, "Your booking could not be completed. Please try again.");
      setError(requestError?.response?.status === 409 ? `Availability changed. ${message}` : message);
      if (requestError?.response?.status === 409) await onInventoryConflict?.();
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      title="Book tickets"
      description="Review your event and choose how many tickets you need. Availability is confirmed when you book."
      onClose={onClose}
    >
      <div className="rounded-2xl bg-page p-4">
        <p className="font-bold text-midnight">{event.name}</p>
        <p className="mt-1 text-sm text-secondary">{formatEventDate(event.starts_at)} · {event.venue}</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-primary">{formatInr(event.ticket_price)} per ticket</span>
          <span className="text-secondary">{event.available_seats} available</span>
        </div>
      </div>
      <form className="mt-5 grid gap-5" onSubmit={handleSubmit} noValidate>
        {error && <Feedback>{error}</Feedback>}
        <label htmlFor="ticket-quantity" className="grid gap-2 text-sm font-semibold text-midnight">
          Ticket quantity
          <input
            id="ticket-quantity"
            name="tickets"
            type="number"
            min="1"
            max={event.available_seats}
            step="1"
            inputMode="numeric"
            value={quantity}
            onChange={(inputEvent) => setQuantity(inputEvent.target.value)}
            className="min-h-12 rounded-xl border border-border px-4 text-base outline-none focus:border-violet focus:ring-4 focus:ring-violet/15"
          />
        </label>
        <div className="flex items-center justify-between rounded-xl border border-violet/15 bg-soft-violet px-4 py-3">
          <span className="text-sm font-semibold text-midnight">Estimated total</span>
          <span className="text-lg font-bold text-violet">{formatInr(validQuantity ? multiplyMoney(event.ticket_price, amount) : "0.00")}</span>
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!validQuantity || pending}>
            {pending ? "Booking…" : "Confirm booking"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
