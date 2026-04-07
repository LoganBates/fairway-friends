import Link from "next/link";
import { addDays } from "date-fns";

import { FlashBanner } from "@/components/flash-banner";
import { StatusPill } from "@/components/status-pill";
import { describeDay, formatTeeTimeLabel, getSeatOwnerSummary } from "@/lib/presentation";
import { listTeeTimes } from "@/lib/repository";

type DashboardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;
  const teeTimes = await listTeeTimes({
    from: new Date().toISOString(),
    to: addDays(new Date(), 60).toISOString(),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-[1.4fr_0.8fr]">
        <section className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 shadow-2xl shadow-black/20">
          <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Shared schedule</p>
          <h1 className="mt-3 font-serif text-4xl text-white sm:text-5xl">
            Organize your regular foursome without the text-thread scramble.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-stone-300">
            Every tee time shows live seat counts, a first-come queue, and who is already in.
            When a player drops, the next waitlisted seat moves up automatically.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/tee-times/new"
              className="rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#0b140f] transition hover:bg-[#dcc995]"
            >
              Post a tee time
            </Link>
            <Link
              href="/calendar"
              className="rounded-full border border-white/15 px-5 py-3 text-sm font-semibold text-stone-100 transition hover:border-white/30"
            >
              Open calendar
            </Link>
          </div>
        </section>
        <section className="rounded-[2rem] border border-white/10 bg-black/25 p-6">
          <p className="text-xs uppercase tracking-[0.35em] text-stone-400">At a glance</p>
          <dl className="mt-6 grid gap-4">
            <div className="rounded-3xl border border-white/8 bg-white/[0.03] p-4">
              <dt className="text-sm text-stone-400">Upcoming tee times</dt>
              <dd className="mt-1 text-4xl font-semibold text-white">{teeTimes.length}</dd>
            </div>
            <div className="rounded-3xl border border-white/8 bg-white/[0.03] p-4">
              <dt className="text-sm text-stone-400">Seats still open</dt>
              <dd className="mt-1 text-4xl font-semibold text-white">
                {teeTimes.reduce((total, teeTime) => total + teeTime.openSeatCount, 0)}
              </dd>
            </div>
            <div className="rounded-3xl border border-white/8 bg-white/[0.03] p-4">
              <dt className="text-sm text-stone-400">Waitlisted seats</dt>
              <dd className="mt-1 text-4xl font-semibold text-white">
                {teeTimes.reduce((total, teeTime) => total + teeTime.waitlistCount, 0)}
              </dd>
            </div>
          </dl>
        </section>
      </div>
      <FlashBanner message={typeof params.message === "string" ? params.message : null} />
      <FlashBanner
        message={typeof params.error === "string" ? params.error : null}
        tone="error"
      />
      <section className="grid gap-4">
        {teeTimes.map((teeTime) => (
          <article
            key={teeTime.id}
            className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-5 shadow-xl shadow-black/10"
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-stone-500">
                  {describeDay(new Date(teeTime.startAt))}
                </p>
                <h2 className="mt-2 font-serif text-3xl text-white">{teeTime.courseName}</h2>
                <p className="mt-2 text-sm text-stone-300">
                  {formatTeeTimeLabel(teeTime.startAt)} · Created by {teeTime.creatorName}
                </p>
                {teeTime.notes ? (
                  <p className="mt-4 max-w-xl text-sm leading-6 text-stone-400">{teeTime.notes}</p>
                ) : null}
              </div>
              <div className="flex flex-col items-start gap-3">
                <StatusPill teeTime={teeTime} />
                <Link
                  href={`/tee-times/${teeTime.id}`}
                  className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-stone-100 transition hover:border-white/25"
                >
                  Open details
                </Link>
              </div>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-3xl border border-white/8 bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.25em] text-stone-500">Booked seats</p>
                <div className="mt-3 grid gap-2">
                  {teeTime.bookedSeats.map((seat) => (
                    <div
                      key={seat.id}
                      className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3"
                    >
                      <div>
                        <p className="font-medium text-white">{seat.label}</p>
                        <p className="text-sm text-stone-400">{getSeatOwnerSummary(seat)}</p>
                      </div>
                      <span className="text-xs uppercase tracking-[0.25em] text-stone-500">
                        {seat.seatType}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-3xl border border-white/8 bg-black/20 p-4">
                <p className="text-xs uppercase tracking-[0.25em] text-stone-500">Waitlist</p>
                <div className="mt-3 grid gap-2">
                  {teeTime.waitlistSeats.length > 0 ? (
                    teeTime.waitlistSeats.map((seat) => (
                      <div
                        key={seat.id}
                        className="flex items-center justify-between rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3"
                      >
                        <div>
                          <p className="font-medium text-amber-50">{seat.label}</p>
                          <p className="text-sm text-amber-100/70">{seat.bookedByName}</p>
                        </div>
                        <span className="text-sm font-semibold text-amber-100">
                          #{seat.waitlistPosition}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/8 px-4 py-6 text-sm text-stone-500">
                      No one is waiting for this slot yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

