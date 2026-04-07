import { FlashBanner } from "@/components/flash-banner";
import { createTeeTimeAction } from "@/app/actions";

type NewTeeTimePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewTeeTimePage({ searchParams }: NewTeeTimePageProps) {
  const params = await searchParams;

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Create a tee time</p>
        <h1 className="mt-2 font-serif text-4xl text-white">Put the next round on the board.</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-stone-300">
          The app will reserve one seat for you automatically, fan out the notification, and
          leave the remaining spots first-come first-served.
        </p>
      </div>
      <FlashBanner message={typeof params.message === "string" ? params.message : null} />
      <FlashBanner
        message={typeof params.error === "string" ? params.error : null}
        tone="error"
      />
      <form
        action={createTeeTimeAction}
        className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 shadow-2xl shadow-black/20"
      >
        <div className="grid gap-5">
          <label className="grid gap-2 text-sm text-stone-300">
            Course
            <input
              type="text"
              name="courseName"
              required
              placeholder="CommonGround"
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none ring-0 transition placeholder:text-stone-500 focus:border-[#cdb57a]"
            />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="grid gap-2 text-sm text-stone-300">
              Start time
              <input
                type="datetime-local"
                name="startAt"
                required
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none transition focus:border-[#cdb57a]"
              />
            </label>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-sm text-stone-400">
              <p className="text-xs uppercase tracking-[0.25em] text-stone-500">Capacity</p>
              <p className="mt-2 text-2xl font-semibold text-white">4 seats</p>
              <p className="mt-1">One is yours automatically. The rest open immediately.</p>
            </div>
          </div>
          <label className="grid gap-2 text-sm text-stone-300">
            Notes
            <textarea
              name="notes"
              rows={4}
              placeholder="Cart notes, 9 vs 18, who already booked, etc."
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none transition placeholder:text-stone-500 focus:border-[#cdb57a]"
            />
          </label>
        </div>
        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            className="rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#09110d] transition hover:bg-[#dcc995]"
          >
            Create and notify group
          </button>
        </div>
      </form>
    </div>
  );
}

