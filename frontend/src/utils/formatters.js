export function formatInr(amount) {
  const value = String(amount ?? "0");
  const negative = value.startsWith("-");
  const unsigned = negative ? value.slice(1) : value;
  const [integerPart, fractionPart] = unsigned.split(".");
  const digits = integerPart || "0";
  const tail = digits.slice(-3);
  const head = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = head ? `${head},${tail}` : tail;
  const fraction = fractionPart ? `.${fractionPart}` : "";
  return `${negative ? "−" : ""}₹${grouped}${fraction}`;
}

export function multiplyMoney(amount, quantity) {
  const [whole = "0", fraction = ""] = String(amount ?? "0").split(".");
  const scale = 2;
  const minorUnits = BigInt(`${whole}${fraction.padEnd(scale, "0").slice(0, scale)}`);
  const total = minorUnits * BigInt(quantity);
  const digits = total.toString().padStart(scale + 1, "0");
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
}

export function formatEventDate(value, options = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date to be announced";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...options,
  }).format(date);
}

export function eventHasStarted(value, now = Date.now()) {
  const start = new Date(value).getTime();
  return Number.isNaN(start) || start <= now;
}

export function getApiErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (typeof data?.detail === "string") return data.detail;
  if (data && typeof data === "object") {
    const firstFieldError = Object.values(data).flat().find((item) => typeof item === "string");
    if (firstFieldError) return firstFieldError;
  }
  return fallback;
}
