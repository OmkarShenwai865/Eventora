import { BrandMark } from "../../components/BrandMark.jsx";

export function AuthFrame({ eyebrow, title, children, footer }) {
  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(320px,0.92fr)_1.08fr]">
      <aside className="relative hidden min-h-screen overflow-hidden bg-gradient-to-br from-midnight via-midnight to-violet px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute inset-0 opacity-25" aria-hidden="true">
          <svg className="h-full w-full" viewBox="0 0 600 900" fill="none" preserveAspectRatio="xMidYMid slice">
            <circle cx="485" cy="190" r="180" stroke="white" strokeWidth="1.5" />
            <circle cx="485" cy="190" r="125" stroke="white" strokeWidth="1.5" />
            <path d="M-30 690 275 385l355 355" stroke="white" strokeWidth="1.5" />
            <path d="M-25 760 300 435l330 330" stroke="white" strokeWidth="1.5" />
          </svg>
        </div>
        <BrandMark inverse />
        <div className="relative z-10 max-w-xl pb-16">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.24em] text-violet-200">Your next story starts here</p>
          <p className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            Find the room where your people are.
          </p>
          <p className="mt-5 max-w-md text-base leading-7 text-slate-200">
            Live music, new ideas, and one-of-a-kind moments are closer than you think.
          </p>
        </div>
        <p className="relative z-10 text-xs text-slate-300">Eventora · Make moments. Not just plans.</p>
      </aside>

      <section className="flex min-h-screen flex-col justify-center px-5 py-8 sm:px-10 lg:px-12 xl:px-20">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-10 lg:hidden"><BrandMark /></div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet">{eyebrow}</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-midnight sm:text-4xl">{title}</h1>
          {children}
          <div className="mt-8 border-t border-border pt-6 text-sm text-secondary">{footer}</div>
        </div>
      </section>
    </main>
  );
}
