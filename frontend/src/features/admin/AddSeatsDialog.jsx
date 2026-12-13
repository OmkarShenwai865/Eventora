import { useState } from "react";
import { Button } from "../../components/Button.jsx";
import { Feedback } from "../../components/Feedback.jsx";
import { Modal } from "../../components/Modal.jsx";
import { getApiErrorMessage } from "../../utils/formatters.js";

const MAX_INT = 2_147_483_647;

export function AddSeatsDialog({ event, onClose, onAdd }) {
  const [rawSeats, setRawSeats] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const quantity = Number(rawSeats);
  const valid = /^\d+$/.test(rawSeats)
    && Number.isSafeInteger(quantity)
    && quantity > 0
    && quantity <= MAX_INT
    && BigInt(quantity) + BigInt(event.available_seats) <= BigInt(MAX_INT);
  const validationMessage = "Enter a positive whole number that keeps availability within the supported limit.";

  async function submit(formEvent) {
    formEvent.preventDefault();
    if (!valid) {
      setError(validationMessage);
      return;
    }
    setError("");
    setPending(true);
    try {
      await onAdd(quantity);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Seats could not be added. Refresh availability and try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title="Add Seats" description={`Current availability: ${event.available_seats} available seats. This adds inventory without changing existing bookings.`} onClose={pending ? () => {} : onClose}>
      <form className="space-y-4" onSubmit={submit} noValidate>
        <label htmlFor="seats-to-add" className="grid gap-1.5 text-sm font-semibold text-midnight">
          Seats to add
          <input
            id="seats-to-add"
            aria-label="Seats to add"
            type="number"
            min="1"
            max={String(Math.max(0, MAX_INT - event.available_seats))}
            step="1"
            value={rawSeats}
            disabled={pending}
            className="filter-input"
            onChange={(inputEvent) => { setRawSeats(inputEvent.target.value); setError(""); }}
          />
        </label>
        {(error || (rawSeats && !valid)) && <Feedback>{error || validationMessage}</Feedback>}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button type="submit" disabled={pending || !valid}>{pending ? "Adding seats…" : "Add Seats"}</Button>
        </div>
      </form>
    </Modal>
  );
}
