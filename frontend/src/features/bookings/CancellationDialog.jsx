import { useState } from "react";
import { bookingApi } from "../../api/client.js";
import { Button } from "../../components/Button.jsx";
import { Feedback } from "../../components/Feedback.jsx";
import { Modal } from "../../components/Modal.jsx";
import { getApiErrorMessage } from "../../utils/formatters.js";

export function CancellationDialog({ booking, onClose, onCancelled, onConflict }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function confirmCancellation() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const { data } = await bookingApi.cancel(booking.id);
      onCancelled(data);
    } catch (requestError) {
      if (requestError?.response?.status === 409) {
        setError(getApiErrorMessage(requestError, "This booking can no longer be cancelled."));
        await onConflict?.();
      } else {
        setError(getApiErrorMessage(requestError, "We couldn’t cancel this booking. Please try again."));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      title="Cancel booking"
      description={`Cancel ${booking.tickets} ticket${booking.tickets === 1 ? "" : "s"} for ${booking.event_name}? This returns the tickets to the event and cannot be undone.`}
      onClose={onClose}
    >
      {error && <Feedback className="mb-4">{error}</Feedback>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" disabled={pending} onClick={onClose}>Keep booking</Button>
        <Button variant="danger" disabled={pending} onClick={confirmCancellation}>
          {pending ? "Cancelling…" : "Confirm cancellation"}
        </Button>
      </div>
    </Modal>
  );
}
