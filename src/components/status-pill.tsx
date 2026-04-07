import { getTeeTimeStateClass, getTeeTimeStateLabel } from "@/lib/presentation";
import type { TeeTimeView } from "@/lib/types";

export function StatusPill({ teeTime }: { teeTime: TeeTimeView }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] ${getTeeTimeStateClass(
        teeTime,
      )}`}
    >
      {getTeeTimeStateLabel(teeTime)}
    </span>
  );
}

