import { useState } from "react";
import { Button } from "../../components/Button.jsx";
import { Feedback } from "../../components/Feedback.jsx";
import { Modal } from "../../components/Modal.jsx";
import { getApiErrorMessage } from "../../utils/formatters.js";

const MAX_INT = 2_147_483_647;
const pricePattern = /^\d{1,8}(?:\.\d{1,2})?$/;

function toLocalInput(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function initialValues(event) {
  return {
    event_code: event?.event_code ?? "",
    name: event?.name ?? "",
    venue: event?.venue ?? "",
    category: event?.category ?? "",
    starts_at: event ? toLocalInput(event.starts_at) : "",
    ticket_price: event?.ticket_price ?? "",
    available_seats: event === undefined ? "" : String(event.available_seats),
  };
}

function validate(values) {
  for (const key of ["event_code", "name", "venue", "category", "starts_at", "ticket_price", "available_seats"]) {
    if (!String(values[key]).trim()) return "All Event fields are required.";
  }
  if (!pricePattern.test(values.ticket_price) || !Number.isFinite(Number(values.ticket_price))) {
    return "Enter a nonnegative price with up to two decimal places.";
  }
  const seats = Number(values.available_seats);
  if (!/^\d+$/.test(values.available_seats) || !Number.isSafeInteger(seats) || seats > MAX_INT) {
    return "Available seats must be a whole number from 0 to 2,147,483,647.";
  }
  if (Number.isNaN(new Date(values.starts_at).getTime())) return "Enter a valid event date and time.";
  return "";
}

export function EventForm({ event, onClose, onSave }) {
  const editing = Boolean(event);
  const [values, setValues] = useState(() => initialValues(event));
  const [validationError, setValidationError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [pending, setPending] = useState(false);

  function change(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
    setValidationError("");
    setRequestError("");
  }

  async function submit(formEvent) {
    formEvent.preventDefault();
    const problem = validate(values);
    if (problem) {
      setValidationError(problem);
      return;
    }

    setPending(true);
    setRequestError("");
    const payload = {
      event_code: values.event_code.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category.trim(),
      starts_at: new Date(values.starts_at).toISOString(),
      ticket_price: values.ticket_price,
      available_seats: Number(values.available_seats),
    };
    try {
      await onSave(payload);
    } catch (error) {
      setRequestError(getApiErrorMessage(error, "The Event could not be saved. Check the fields and try again."));
    } finally {
      setPending(false);
    }
  }

  const fields = [
    ["event_code", "Event code", "text", "EVT-MUM-MUSIC"],
    ["name", "Name", "text", "Event name"],
    ["venue", "Venue", "text", "Venue"],
    ["category", "Category", "text", "Category"],
    ["starts_at", "Starts at", "datetime-local", ""],
    ["ticket_price", "Ticket price", "number", "0.00"],
    ["available_seats", "Available seats", "number", "0"],
  ];

  return (
    <Modal
      title={editing ? "Edit Event" : "Create Event"}
      description={editing ? "Update the complete Event record. Available seats replace the current value; use Add Seats to increment inventory." : "Add an upcoming Event to Eventora."}
      onClose={pending ? () => {} : onClose}
    >
      <form className="space-y-4" onSubmit={submit} noValidate>
        {fields.map(([key, label, type, placeholder]) => (
          <label key={key} className="grid gap-1.5 text-sm font-semibold text-midnight" htmlFor={`event-${key}`}>
            {label}
            <input
              id={`event-${key}`}
              aria-label={label}
              type={type}
              min={key === "ticket_price" || key === "available_seats" ? "0" : undefined}
              max={key === "available_seats" ? String(MAX_INT) : undefined}
              step={key === "ticket_price" ? "0.01" : key === "available_seats" ? "1" : undefined}
              value={values[key]}
              placeholder={placeholder}
              disabled={pending}
              className="filter-input"
              onChange={(inputEvent) => change(key, inputEvent.target.value)}
            />
          </label>
        ))}
        {(validationError || requestError) && <Feedback>{validationError || requestError}</Feedback>}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Save Changes" : "Save Event"}</Button>
        </div>
      </form>
    </Modal>
  );
}
