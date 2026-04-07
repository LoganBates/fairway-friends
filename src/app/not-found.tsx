import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(180deg,_#0c1b17_0%,_#06100c_100%)] px-6 text-stone-100">
      <div className="max-w-xl rounded-[2rem] border border-white/10 bg-white/[0.04] p-10 text-center">
        <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Not found</p>
        <h1 className="mt-4 font-serif text-5xl text-white">That tee time card is not on the board.</h1>
        <p className="mt-4 text-base leading-7 text-stone-300">
          The link is broken, the tee time was removed, or the page never existed.
        </p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#08100d] transition hover:bg-[#dcc995]"
        >
          Back to the schedule
        </Link>
      </div>
    </div>
  );
}

