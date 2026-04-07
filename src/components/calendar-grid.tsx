import Link from "next/link";
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import { formatCalendarKey, formatMonthLabel, getTeeTimeStateClass } from "@/lib/presentation";
import type { TeeTimeView } from "@/lib/types";

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarGrid({
  month,
  teeTimes,
}: {
  month: Date;
  teeTimes: TeeTimeView[];
}) {
  const interval = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month)),
    end: endOfWeek(endOfMonth(month)),
  });

  const grouped = teeTimes.reduce<Record<string, TeeTimeView[]>>((accumulator, teeTime) => {
    const key = formatCalendarKey(teeTime.startAt);
    accumulator[key] ??= [];
    accumulator[key].push(teeTime);
    return accumulator;
  }, {});

  return (
    <section className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-4 shadow-2xl shadow-black/20">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-stone-400">Calendar view</p>
          <h2 className="font-serif text-3xl text-white">{formatMonthLabel(month)}</h2>
        </div>
        <Link
          href="/tee-times/new"
          className="rounded-full border border-white/10 px-4 py-2 text-sm text-stone-300 transition hover:text-white"
        >
          Add tee time
        </Link>
      </div>
      <div className="grid grid-cols-7 gap-2 text-xs uppercase tracking-[0.25em] text-stone-500">
        {weekdayLabels.map((label) => (
          <div key={label} className="px-2 py-1">
            {label}
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-7">
        {interval.map((day) => {
          const dayKey = formatCalendarKey(day);
          const dayTeeTimes = grouped[dayKey] ?? [];

          return (
            <div
              key={day.toISOString()}
              className={`min-h-36 rounded-3xl border p-3 ${
                isSameMonth(day, month)
                  ? "border-white/10 bg-black/20"
                  : "border-white/5 bg-white/[0.02] text-stone-500"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="font-semibold">{day.getDate()}</span>
                <span className="text-[11px] uppercase tracking-[0.25em] text-stone-500">
                  {dayTeeTimes.length} tee
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {dayTeeTimes.map((teeTime) => (
                  <Link
                    key={teeTime.id}
                    href={`/tee-times/${teeTime.id}`}
                    className={`rounded-2xl border px-3 py-2 text-sm ${getTeeTimeStateClass(
                      teeTime,
                    )}`}
                  >
                    <p className="font-medium">{teeTime.courseName}</p>
                    <p className="mt-1 text-xs text-stone-200">
                      {new Intl.DateTimeFormat("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      }).format(new Date(teeTime.startAt))}
                    </p>
                  </Link>
                ))}
                {dayTeeTimes.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 px-3 py-4 text-xs text-stone-500">
                    No tee times
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
