import Link from "next/link";
import { redirect } from "next/navigation";

import { signInAction } from "@/app/actions";
import { FlashBanner } from "@/components/flash-banner";
import { getViewer } from "@/lib/auth";
import { isDemoMode } from "@/lib/env";

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [params, viewer] = await Promise.all([searchParams, getViewer()]);

  if (viewer) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(172,203,132,0.14),_transparent_30%),linear-gradient(180deg,_#10201c_0%,_#07110d_100%)] px-4 py-12 text-stone-100 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-[2.5rem] border border-white/10 bg-white/[0.05] p-8 shadow-2xl shadow-black/30">
          <p className="text-xs uppercase tracking-[0.4em] text-stone-400">Fairway Friends</p>
          <h1 className="mt-4 max-w-xl font-serif text-5xl leading-tight text-white">
            Shared tee times, clean waitlists, no group-chat chaos.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-stone-300">
            This app is built for one private golf group: anyone can post a tee time, members can
            claim up to four seats, and open spots roll to the waitlist automatically.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              ["First come", "Seat locking happens in booking order."],
              ["Named guests", "Extra seats stay tied to the member who booked them."],
              ["Waitlist", "Canceled seats auto-promote the next queued seat."],
            ].map(([title, description]) => (
              <div
                key={title}
                className="rounded-3xl border border-white/8 bg-black/20 p-4 text-sm text-stone-300"
              >
                <p className="font-semibold text-white">{title}</p>
                <p className="mt-2 leading-6 text-stone-400">{description}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-[2.5rem] border border-white/10 bg-black/25 p-8 shadow-2xl shadow-black/30">
          <FlashBanner message={typeof params.message === "string" ? params.message : null} />
          <FlashBanner
            message={typeof params.error === "string" ? params.error : null}
            tone="error"
          />
          <div className="mt-3">
            <p className="text-xs uppercase tracking-[0.35em] text-stone-400">
              {isDemoMode ? "Demo access" : "Member sign in"}
            </p>
            <h2 className="mt-2 font-serif text-3xl text-white">
              {isDemoMode ? "Open the demo app" : "Sign in to your group"}
            </h2>
          </div>
          {isDemoMode ? (
            <div className="mt-6 grid gap-4">
              <p className="text-sm leading-6 text-stone-300">
                Supabase credentials are not set yet, so the app is using seeded demo members and
                sample tee times. The dashboard is live and ready for UI testing.
              </p>
              <Link
                href="/dashboard"
                className="inline-flex w-fit rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#09110d] transition hover:bg-[#dcc995]"
              >
                Continue in demo mode
              </Link>
            </div>
          ) : (
            <form action={signInAction} className="mt-6 grid gap-4">
              <label className="grid gap-2 text-sm text-stone-300">
                Email
                <input
                  type="email"
                  name="email"
                  required
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <label className="grid gap-2 text-sm text-stone-300">
                Password
                <input
                  type="password"
                  name="password"
                  required
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <button
                type="submit"
                className="rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#09110d] transition hover:bg-[#dcc995]"
              >
                Sign in
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
