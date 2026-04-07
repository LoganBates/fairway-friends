import {
  format,
  isSameDay,
  isToday,
  isTomorrow,
  isYesterday,
} from "date-fns";

import type { SeatView, TeeTimeView } from "@/lib/types";

export function formatTeeTimeLabel(value: string) {
  return format(new Date(value), "EEEE, MMM d · h:mm a");
}

export function formatCalendarKey(value: string | Date) {
  return format(new Date(value), "yyyy-MM-dd");
}

export function formatMonthLabel(value: Date) {
  return format(value, "MMMM yyyy");
}

export function describeDay(date: Date) {
  if (isToday(date)) {
    return "Today";
  }

  if (isTomorrow(date)) {
    return "Tomorrow";
  }

  if (isYesterday(date)) {
    return "Yesterday";
  }

  return format(date, "EEEE");
}

export function getTeeTimeState(teeTime: TeeTimeView) {
  if (teeTime.openSeatCount > 0) {
    return "open";
  }

  if (teeTime.waitlistCount > 0) {
    return "waitlist";
  }

  return "full";
}

export function getTeeTimeStateLabel(teeTime: TeeTimeView) {
  const state = getTeeTimeState(teeTime);

  if (state === "open") {
    return `${teeTime.openSeatCount} open`;
  }

  if (state === "waitlist") {
    return `Waitlist ${teeTime.waitlistCount}`;
  }

  return "Full";
}

export function getTeeTimeStateClass(teeTime: TeeTimeView) {
  const state = getTeeTimeState(teeTime);

  if (state === "open") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-200";
  }

  if (state === "waitlist") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-100";
  }

  return "border-rose-500/30 bg-rose-500/10 text-rose-100";
}

export function getSeatOwnerSummary(seat: SeatView) {
  return seat.seatType === "self" ? `${seat.bookedByName} playing` : `${seat.bookedByName}'s guest`;
}

export function occursOnDay(teeTime: TeeTimeView, day: Date) {
  return isSameDay(new Date(teeTime.startAt), day);
}
