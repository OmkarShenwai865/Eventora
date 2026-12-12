export function BrandMark({ inverse = false, compact = false }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${compact ? "text-lg" : "gap-2.5 text-xl"} ${inverse ? "text-white" : "text-midnight"}`}>
      <span className={`grid place-items-center rounded-xl bg-violet font-bold text-white shadow-sm ${compact ? "size-8" : "size-10"}`} aria-hidden="true">
        E
      </span>
      Eventora
    </span>
  );
}
