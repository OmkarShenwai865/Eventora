function App() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-white sm:px-10">
      <div className="mx-auto flex min-h-[80vh] max-w-6xl flex-col">
        <a
          aria-label="Eventora home"
          className="inline-flex w-fit items-center gap-3 text-lg font-semibold tracking-tight"
          href="/"
        >
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-xl bg-indigo-400 font-black text-slate-950"
          >
            E
          </span>
          Eventora
        </a>

        <section className="flex flex-1 flex-col justify-center py-20">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.24em] text-indigo-300">
            Find your next experience
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
            Events for the moments that matter.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
            Your event booking experience will take shape here.
          </p>
          <div className="mt-10 inline-flex w-fit items-center gap-2 rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-300">
            <span aria-hidden="true" className="size-2 rounded-full bg-emerald-400" />
            Application setup is ready
          </div>
        </section>

        <footer className="border-t border-slate-800 pt-5 text-sm text-slate-400">
          Eventora ? Event ticket booking and management
        </footer>
      </div>
    </main>
  );
}

export default App;
