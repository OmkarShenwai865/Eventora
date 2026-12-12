const motifs = {
  Music: { icon: "♫", from: "from-violet-200", to: "to-indigo-100" },
  Theatre: { icon: "✦", from: "from-rose-100", to: "to-violet-100" },
  Technology: { icon: "⌘", from: "from-sky-100", to: "to-violet-100" },
  Comedy: { icon: "☺", from: "from-amber-100", to: "to-rose-100" },
  Food: { icon: "✿", from: "from-orange-100", to: "to-amber-100" },
  Culture: { icon: "❋", from: "from-fuchsia-100", to: "to-indigo-100" },
  Sports: { icon: "◉", from: "from-emerald-100", to: "to-cyan-100" },
  Film: { icon: "▣", from: "from-blue-100", to: "to-slate-100" },
};

export function EventArtwork({ category }) {
  const motif = motifs[category] ?? { icon: "✧", from: "from-violet-100", to: "to-sky-100" };
  return (
    <div className={`relative grid h-36 place-items-center overflow-hidden bg-gradient-to-br ${motif.from} ${motif.to}`} aria-hidden="true">
      <span className="absolute -right-5 -top-10 size-32 rounded-full border border-white/70" />
      <span className="absolute -bottom-16 -left-4 size-40 rounded-full border border-white/70" />
      <span className="relative grid size-20 place-items-center rounded-3xl border border-white/80 bg-white/55 text-5xl text-violet shadow-lg shadow-violet/10 backdrop-blur-sm">
        {motif.icon}
      </span>
    </div>
  );
}
