import { addMonths, parse } from "date-fns";
import Link from "next/link";

import { CalendarGrid } from "@/components/calendar-grid";
import { FlashBanner } from "@/components/flash-banner";
import { listTeeTimes } from "@/lib/repository";

type CalendarPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function getMonthParam(value: string | string[] | undefined) {
  if (typeof value !== "string" || value.length !== 7) {
    return new Date();
  }

  const parsed = parse(value, "yyyy-MM", new Date());
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const params = await searchParams;
  const month = getMonthParam(params.month);
  const nextMonth = addMonths(month, 1);
  const previousMonth = addMonths(month, -1);
  const teeTimes = await listTeeTimes({
    from: previousMonth.toISOString(),
    to: nextMonth.toISOString(),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Calendar</p>
          <h1 className="mt-2 font-serif text-4xl text-white">See the month before you commit.</h1>
        </div>
        <div className="flex gap-3">
          <Link
            href={`/calendar?month=${previousMonth.toISOString().slice(0, 7)}`}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-stone-200 transition hover:border-white/30"
          >
            Previous
          </Link>
          <Link
            href={`/calendar?month=${nextMonth.toISOString().slice(0, 7)}`}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-stone-200 transition hover:border-white/30"
          >
            Next
          </Link>
        </div>
      </div>
      <FlashBanner message={typeof params.message === "string" ? params.message : null} />
      <FlashBanner
        message={typeof params.error === "string" ? params.error : null}
        tone="error"
      />
      <CalendarGrid month={month} teeTimes={teeTimes} />
    </div>
  );
}

