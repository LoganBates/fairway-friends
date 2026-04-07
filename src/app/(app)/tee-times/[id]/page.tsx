import { notFound } from "next/navigation";

import {
  cancelSeatsAction,
  joinTeeTimeAction,
  joinWaitlistAction,
  updateGuestNameAction,
} from "@/app/actions";
import { FlashBanner } from "@/components/flash-banner";
import { StatusPill } from "@/components/status-pill";
import { requireViewer } from "@/lib/auth";
import { formatTeeTimeLabel, getSeatOwnerSummary } from "@/lib/presentation";
import { getTeeTime } from "@/lib/repository";

type TeeTimeDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TeeTimeDetailPage({
  params,
  searchParams,
}: TeeTimeDetailPageProps) {
  const [{ id }, query, viewer] = await Promise.all([
    params,
    searchParams,
    requireViewer(),
  ]);
  const teeTime = await getTeeTime(id);

  if (!teeTime) {
    notFound();
  }

  const viewerSeats = [...teeTime.bookedSeats, ...teeTime.waitlistSeats].filter(
    (seat) => seat.bookedBy === viewer.id,
  );
  const cancellableSeats = viewerSeats.filter((seat) => seat.status !== "canceled");
  const guestSeats = viewerSeats.filter((seat) => seat.seatType === "guest" && seat.status !== "canceled");

  return (
    <div className="grid gap-6">
      <FlashBanner message={typeof query.message === "string" ? query.message : null} />
      <FlashBanner
        message={typeof query.error === "string" ? query.error : null}
        tone="error"
      />
      <section className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 shadow-2xl shadow-black/20">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Tee time details</p>
            <h1 className="mt-2 font-serif text-4xl text-white">{teeTime.courseName}</h1>
            <p className="mt-3 text-sm text-stone-300">
              {formatTeeTimeLabel(teeTime.startAt)} · Posted by {teeTime.creatorName}
            </p>
            {teeTime.notes ? (
              <p className="mt-4 max-w-2xl text-base leading-7 text-stone-300">{teeTime.notes}</p>
            ) : null}
          </div>
          <StatusPill teeTime={teeTime} />
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="grid gap-6">
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-2xl text-white">Booked seats</h2>
              <span className="text-sm text-stone-400">
                {teeTime.bookedSeatCount} / {teeTime.capacity}
              </span>
            </div>
            <div className="grid gap-3">
              {teeTime.bookedSeats.map((seat) => (
                <div
                  key={seat.id}
                  className="flex items-center justify-between rounded-3xl border border-white/8 bg-black/20 px-4 py-4"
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
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-2xl text-white">Waitlist</h2>
              <span className="text-sm text-stone-400">{teeTime.waitlistCount} queued</span>
            </div>
            <div className="grid gap-3">
              {teeTime.waitlistSeats.length > 0 ? (
                teeTime.waitlistSeats.map((seat) => (
                  <div
                    key={seat.id}
                    className="flex items-center justify-between rounded-3xl border border-amber-500/20 bg-amber-500/10 px-4 py-4"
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
                <div className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-sm text-stone-500">
                  Nobody is on the waitlist yet.
                </div>
              )}
            </div>
          </div>
        </section>
        <aside className="grid gap-6">
          <section className="rounded-[2rem] border border-white/10 bg-black/25 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-stone-400">Join now</p>
            <h2 className="mt-2 font-serif text-2xl text-white">Book seats</h2>
            <p className="mt-3 text-sm leading-6 text-stone-400">
              Book your spot and up to three named guests. If the card is full, use the waitlist
              section below instead.
            </p>
            <form action={joinTeeTimeAction} className="mt-5 grid gap-3">
              <input type="hidden" name="teeTimeId" value={teeTime.id} />
              <input type="hidden" name="redirectTo" value={`/tee-times/${teeTime.id}`} />
              <label className="grid gap-2 text-sm text-stone-300">
                Seats to book
                <select
                  name="seatCount"
                  defaultValue={Math.min(Math.max(teeTime.openSeatCount, 1), 4)}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                >
                  {[1, 2, 3, 4]
                    .filter((value) => value <= teeTime.openSeatCount)
                    .map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm text-stone-300">
                Guest 1
                <input
                  type="text"
                  name="guestName1"
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <label className="grid gap-2 text-sm text-stone-300">
                Guest 2
                <input
                  type="text"
                  name="guestName2"
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <label className="grid gap-2 text-sm text-stone-300">
                Guest 3
                <input
                  type="text"
                  name="guestName3"
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <button
                type="submit"
                disabled={teeTime.openSeatCount === 0}
                className="rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#07100d] transition hover:bg-[#dcc995] disabled:cursor-not-allowed disabled:bg-stone-700 disabled:text-stone-300"
              >
                {teeTime.openSeatCount > 0 ? "Book open seats" : "No seats open"}
              </button>
            </form>
          </section>
          <section className="rounded-[2rem] border border-white/10 bg-black/25 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-stone-400">Waitlist</p>
            <h2 className="mt-2 font-serif text-2xl text-white">Line up for the next opening</h2>
            <form action={joinWaitlistAction} className="mt-5 grid gap-3">
              <input type="hidden" name="teeTimeId" value={teeTime.id} />
              <input type="hidden" name="redirectTo" value={`/tee-times/${teeTime.id}`} />
              <label className="grid gap-2 text-sm text-stone-300">
                Seats to waitlist
                <select
                  name="seatCount"
                  defaultValue="1"
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                >
                  {[1, 2, 3, 4].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm text-stone-300">
                Guest 1
                <input
                  type="text"
                  name="guestName1"
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <label className="grid gap-2 text-sm text-stone-300">
                Guest 2
                <input
                  type="text"
                  name="guestName2"
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <label className="grid gap-2 text-sm text-stone-300">
                Guest 3
                <input
                  type="text"
                  name="guestName3"
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                />
              </label>
              <button
                type="submit"
                className="rounded-full border border-white/10 px-5 py-3 text-sm font-semibold text-stone-100 transition hover:border-white/30"
              >
                Join waitlist
              </button>
            </form>
          </section>
          <section className="rounded-[2rem] border border-white/10 bg-black/25 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-stone-400">Manage your seats</p>
            <h2 className="mt-2 font-serif text-2xl text-white">Update or release</h2>
            {guestSeats.length > 0 ? (
              <div className="mt-5 grid gap-3">
                {guestSeats.map((seat) => (
                  <form key={seat.id} action={updateGuestNameAction} className="grid gap-2">
                    <input type="hidden" name="seatId" value={seat.id} />
                    <input type="hidden" name="redirectTo" value={`/tee-times/${teeTime.id}`} />
                    <label className="grid gap-2 text-sm text-stone-300">
                      Rename {seat.label}
                      <input
                        type="text"
                        name="guestName"
                        defaultValue={seat.guestName ?? ""}
                        className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white"
                      />
                    </label>
                    <button
                      type="submit"
                      className="rounded-full border border-white/10 px-4 py-2 text-sm text-stone-100 transition hover:border-white/25"
                    >
                      Save guest name
                    </button>
                  </form>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-stone-400">
                No guest names to update on this tee time yet.
              </p>
            )}
            <form action={cancelSeatsAction} className="mt-6 grid gap-3">
              <input type="hidden" name="teeTimeId" value={teeTime.id} />
              <input type="hidden" name="redirectTo" value={`/tee-times/${teeTime.id}`} />
              <div className="grid gap-2">
                {cancellableSeats.length > 0 ? (
                  cancellableSeats.map((seat) => (
                    <label
                      key={seat.id}
                      className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 text-sm text-stone-200"
                    >
                      <input type="checkbox" name="seatIds" value={seat.id} className="size-4" />
                      <span>
                        {seat.label} · {seat.status === "booked" ? "Booked" : `Waitlist #${seat.waitlistPosition}`}
                      </span>
                    </label>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-sm text-stone-500">
                    You do not hold any seats on this tee time yet.
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="rounded-full border border-rose-500/30 px-5 py-3 text-sm font-semibold text-rose-100 transition hover:border-rose-400/40"
              >
                Release selected seats
              </button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}

