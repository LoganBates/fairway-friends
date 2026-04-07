import { addMinutes, endOfMonth, startOfMonth } from "date-fns";

import { createDemoSnapshot } from "@/lib/mock-data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { env, isDemoMode, isSupabaseConfigured } from "@/lib/env";
import type {
  AppSnapshot,
  CancelSeatsInput,
  CreateInviteInput,
  CreateTeeTimeInput,
  Member,
  NotificationEvent,
  PendingInvite,
  Reservation,
  ReservationSeat,
  SeatView,
  TeeTime,
  TeeTimeView,
  UpdateGuestNameInput,
  UpdateMemberProfileInput,
} from "@/lib/types";

const demoState = createDemoSnapshot();

type TeeTimeRange = {
  from?: string;
  to?: string;
};

type JoinSeatsInput = {
  teeTimeId: string;
  memberId: string;
  seatCount: number;
  guestNames: string[];
};

type CancellationResult = {
  teeTime: TeeTimeView;
  promotedSeats: SeatView[];
  canceledSeats: SeatView[];
};

type BookingResult = {
  teeTime: TeeTimeView;
  bookedSeats: SeatView[];
  waitlistedSeats: SeatView[];
};

function createId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function getMemberMap(snapshot: AppSnapshot) {
  return new Map(snapshot.members.map((member) => [member.id, member]));
}

function getReservationMap(snapshot: AppSnapshot) {
  return new Map(
    snapshot.reservations.map((reservation) => [reservation.id, reservation]),
  );
}

function ensureReservationStatus(snapshot: AppSnapshot, reservationId: string) {
  const reservation = snapshot.reservations.find((entry) => entry.id === reservationId);

  if (!reservation) {
    return;
  }

  const hasActiveSeat = snapshot.seats.some(
    (seat) => seat.reservationId === reservationId && seat.status !== "canceled",
  );

  reservation.status = hasActiveSeat ? "active" : "canceled";
}

function normalizeWaitlist(snapshot: AppSnapshot, teeTimeId: string) {
  const waitlist = snapshot.seats
    .filter((seat) => seat.teeTimeId === teeTimeId && seat.status === "waitlisted")
    .sort((left, right) => (left.waitlistPosition ?? 0) - (right.waitlistPosition ?? 0));

  waitlist.forEach((seat, index) => {
    seat.waitlistPosition = index + 1;
  });
}

function getBookedCount(snapshot: AppSnapshot, teeTimeId: string) {
  return snapshot.seats.filter(
    (seat) => seat.teeTimeId === teeTimeId && seat.status === "booked",
  ).length;
}

function memberSeatCount(snapshot: AppSnapshot, teeTimeId: string, memberId: string) {
  const reservationIds = snapshot.reservations
    .filter((reservation) => reservation.teeTimeId === teeTimeId && reservation.bookedBy === memberId)
    .map((reservation) => reservation.id);

  return snapshot.seats.filter(
    (seat) =>
      reservationIds.includes(seat.reservationId) &&
      (seat.status === "booked" || seat.status === "waitlisted"),
  ).length;
}

function memberHasSelfSeat(snapshot: AppSnapshot, teeTimeId: string, memberId: string) {
  const reservationIds = snapshot.reservations
    .filter((reservation) => reservation.teeTimeId === teeTimeId && reservation.bookedBy === memberId)
    .map((reservation) => reservation.id);

  return snapshot.seats.some(
    (seat) =>
      reservationIds.includes(seat.reservationId) &&
      seat.seatType === "self" &&
      seat.status !== "canceled",
  );
}

function toSeatView(
  seat: ReservationSeat,
  reservation: Reservation,
  member: Member,
): SeatView {
  return {
    ...seat,
    bookedBy: reservation.bookedBy,
    bookedByName: member.displayName,
    bookedByEmail: member.email,
    memberPhone: member.phone,
    memberSmsOptIn: member.smsOptIn,
    reservationCreatedAt: reservation.createdAt,
    label: seat.seatType === "self" ? member.displayName : seat.guestName ?? "Guest",
  };
}

function buildTeeTimeView(snapshot: AppSnapshot, teeTime: TeeTime): TeeTimeView {
  const memberMap = getMemberMap(snapshot);
  const reservationMap = getReservationMap(snapshot);
  const creator = memberMap.get(teeTime.createdBy);

  const activeSeats = snapshot.seats
    .filter((seat) => seat.teeTimeId === teeTime.id && seat.status !== "canceled")
    .map((seat) => {
      const reservation = reservationMap.get(seat.reservationId);
      if (!reservation) {
        return null;
      }

      const member = memberMap.get(reservation.bookedBy);
      if (!member) {
        return null;
      }

      return toSeatView(seat, reservation, member);
    })
    .filter((seat): seat is SeatView => Boolean(seat));

  const bookedSeats = activeSeats.filter((seat) => seat.status === "booked");
  const waitlistSeats = activeSeats
    .filter((seat) => seat.status === "waitlisted")
    .sort((left, right) => (left.waitlistPosition ?? 0) - (right.waitlistPosition ?? 0));

  return {
    ...teeTime,
    creatorName: creator?.displayName ?? "Unknown member",
    bookedSeats,
    waitlistSeats,
    openSeatCount: Math.max(teeTime.capacity - bookedSeats.length, 0),
    bookedSeatCount: bookedSeats.length,
    waitlistCount: waitlistSeats.length,
  };
}

function buildAllTeeTimeViews(snapshot: AppSnapshot, range?: TeeTimeRange) {
  const from = range?.from ? new Date(range.from) : startOfMonth(new Date());
  const to = range?.to ? new Date(range.to) : endOfMonth(addMinutes(new Date(), 31 * 24 * 60));

  return snapshot.teeTimes
    .filter((teeTime) => {
      const date = new Date(teeTime.startAt);
      return date >= from && date <= to;
    })
    .sort((left, right) => left.startAt.localeCompare(right.startAt))
    .map((teeTime) => buildTeeTimeView(snapshot, teeTime));
}

function promoteFromWaitlist(snapshot: AppSnapshot, teeTimeId: string, slots: number) {
  const reservationMap = getReservationMap(snapshot);
  const memberMap = getMemberMap(snapshot);
  const promoted: SeatView[] = [];

  const waitlist = snapshot.seats
    .filter((seat) => seat.teeTimeId === teeTimeId && seat.status === "waitlisted")
    .sort((left, right) => (left.waitlistPosition ?? 0) - (right.waitlistPosition ?? 0))
    .slice(0, slots);

  for (const seat of waitlist) {
    seat.status = "booked";
    seat.waitlistPosition = null;
    seat.promotedAt = new Date().toISOString();

    const reservation = reservationMap.get(seat.reservationId);
    const member = reservation ? memberMap.get(reservation.bookedBy) : null;

    if (reservation && member) {
      promoted.push(toSeatView(seat, reservation, member));
    }
  }

  normalizeWaitlist(snapshot, teeTimeId);
  return promoted;
}

function insertReservationWithSeats(
  snapshot: AppSnapshot,
  input: JoinSeatsInput & { status: "booked" | "waitlisted" },
) {
  const { teeTimeId, memberId, seatCount, guestNames, status } = input;

  const reservation: Reservation = {
    id: createId("reservation"),
    teeTimeId,
    bookedBy: memberId,
    status: "active",
    createdAt: new Date().toISOString(),
  };

  snapshot.reservations.push(reservation);

  const hasSelfSeat = memberHasSelfSeat(snapshot, teeTimeId, memberId);
  const newSeats: ReservationSeat[] = [];

  for (let index = 0; index < seatCount; index += 1) {
    const isSelfSeat = !hasSelfSeat && index === 0;
    const waitlistPosition =
      status === "waitlisted"
        ? snapshot.seats.filter(
            (seat) => seat.teeTimeId === teeTimeId && seat.status === "waitlisted",
          ).length +
          newSeats.filter((seat) => seat.status === "waitlisted").length +
          1
        : null;

    newSeats.push({
      id: createId("seat"),
      reservationId: reservation.id,
      teeTimeId,
      seatType: isSelfSeat ? "self" : "guest",
      guestName: isSelfSeat ? null : guestNames[index - (hasSelfSeat ? 0 : 1)] ?? null,
      status,
      waitlistPosition,
      promotedAt: null,
    });
  }

  snapshot.seats.push(...newSeats);
  normalizeWaitlist(snapshot, teeTimeId);

  const member = snapshot.members.find((entry) => entry.id === memberId);

  if (!member) {
    throw new Error("Member not found.");
  }

  return newSeats.map((seat) => toSeatView(seat, reservation, member));
}

async function createTeeTimeInDemo(
  member: Member,
  input: CreateTeeTimeInput,
): Promise<TeeTimeView> {
  const teeTime: TeeTime = {
    id: createId("tee-time"),
    courseName: input.courseName,
    startAt: new Date(input.startAt).toISOString(),
    createdBy: member.id,
    notes: input.notes?.trim() || null,
    capacity: 4,
    status: "scheduled",
  };

  demoState.teeTimes.push(teeTime);

  const reservation: Reservation = {
    id: createId("reservation"),
    teeTimeId: teeTime.id,
    bookedBy: member.id,
    status: "active",
    createdAt: new Date().toISOString(),
  };

  demoState.reservations.push(reservation);
  demoState.seats.push({
    id: createId("seat"),
    reservationId: reservation.id,
    teeTimeId: teeTime.id,
    seatType: "self",
    guestName: null,
    status: "booked",
    waitlistPosition: null,
    promotedAt: null,
  });

  return buildTeeTimeView(demoState, teeTime);
}

async function createTeeTimeInSupabase(
  member: Member,
  input: CreateTeeTimeInput,
): Promise<TeeTimeView> {
  const client = await createSupabaseServerClient();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await client.rpc("create_tee_time_booking", {
    p_course_name: input.courseName,
    p_start_at: new Date(input.startAt).toISOString(),
    p_notes: input.notes?.trim() || null,
    p_created_by: member.id,
  });

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to create tee time.");
  }

  const teeTime = await getTeeTime(String(data));

  if (!teeTime) {
    throw new Error("Created tee time could not be loaded.");
  }

  return teeTime;
}

async function fetchSupabaseSnapshot(range?: TeeTimeRange) {
  const client = await createSupabaseServerClient();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  let teeTimesQuery = client.from("tee_times").select("*").order("start_at", {
    ascending: true,
  });

  if (range?.from) {
    teeTimesQuery = teeTimesQuery.gte("start_at", range.from);
  }

  if (range?.to) {
    teeTimesQuery = teeTimesQuery.lte("start_at", range.to);
  }

  const { data: teeTimesRaw, error: teeTimesError } = await teeTimesQuery;

  if (teeTimesError) {
    throw new Error(teeTimesError.message);
  }

  const teeTimes: TeeTime[] = (teeTimesRaw ?? []).map((row) => ({
    id: row.id,
    courseName: row.course_name,
    startAt: row.start_at,
    createdBy: row.created_by,
    notes: row.notes,
    capacity: row.capacity,
    status: row.status,
  }));

  const teeTimeIds = teeTimes.map((teeTime) => teeTime.id);

  const [membersResult, reservationsResult, seatsResult, notificationsResult, invitesResult] =
    await Promise.all([
      client.from("members").select("*").order("display_name"),
      teeTimeIds.length
        ? client.from("reservations").select("*").in("tee_time_id", teeTimeIds)
        : Promise.resolve({ data: [], error: null }),
      teeTimeIds.length
        ? client.from("reservation_seats").select("*").in("tee_time_id", teeTimeIds)
        : Promise.resolve({ data: [], error: null }),
      client.from("notification_events").select("*").order("sent_at", { ascending: false }),
      client.from("pending_invites").select("*").order("created_at", { ascending: false }),
    ]);

  if (membersResult.error) {
    throw new Error(membersResult.error.message);
  }

  if (reservationsResult.error) {
    throw new Error(reservationsResult.error.message);
  }

  if (seatsResult.error) {
    throw new Error(seatsResult.error.message);
  }

  if (notificationsResult.error) {
    throw new Error(notificationsResult.error.message);
  }

  if (invitesResult.error) {
    throw new Error(invitesResult.error.message);
  }

  return {
    members: (membersResult.data ?? []).map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      phone: row.phone,
      smsOptIn: row.sms_opt_in,
      role: row.role,
    })),
    teeTimes,
    reservations: (reservationsResult.data ?? []).map((row) => ({
      id: row.id,
      teeTimeId: row.tee_time_id,
      bookedBy: row.booked_by,
      status: row.status,
      createdAt: row.created_at,
    })),
    seats: (seatsResult.data ?? []).map((row) => ({
      id: row.id,
      reservationId: row.reservation_id,
      teeTimeId: row.tee_time_id,
      seatType: row.seat_type,
      guestName: row.guest_name,
      status: row.status,
      waitlistPosition: row.waitlist_position,
      promotedAt: row.promoted_at,
    })),
    notificationEvents: (notificationsResult.data ?? []).map((row) => ({
      id: row.id,
      memberId: row.member_id,
      teeTimeId: row.tee_time_id,
      type: row.type,
      channel: row.channel,
      sentAt: row.sent_at,
      deliveryStatus: row.delivery_status,
      message: row.message,
    })),
    pendingInvites: (invitesResult.data ?? []).map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      invitedBy: row.invited_by,
      createdAt: row.created_at,
      status: row.status,
    })),
  } satisfies AppSnapshot;
}

async function recordNotificationInSupabase(event: Omit<NotificationEvent, "id">) {
  const client = await createSupabaseServerClient();

  if (!client) {
    return;
  }

  await client.from("notification_events").insert({
    member_id: event.memberId,
    tee_time_id: event.teeTimeId,
    type: event.type,
    channel: event.channel,
    sent_at: event.sentAt,
    delivery_status: event.deliveryStatus,
    message: event.message,
  });
}

export async function getCurrentMember() {
  if (!isSupabaseConfigured) {
    return demoState.members[0] ?? null;
  }

  const client = await createSupabaseServerClient();

  if (!client) {
    return null;
  }

  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) {
    return null;
  }

  const { data, error } = await client
    .from("members")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    email: data.email,
    displayName: data.display_name,
    phone: data.phone,
    smsOptIn: data.sms_opt_in,
    role: data.role,
  } satisfies Member;
}

export async function listMembers() {
  if (!isSupabaseConfigured) {
    return demoState.members.toSorted((left, right) =>
      left.displayName.localeCompare(right.displayName),
    );
  }

  const snapshot = await fetchSupabaseSnapshot();
  return snapshot.members;
}

export async function listPendingInvites() {
  if (!isSupabaseConfigured) {
    return demoState.pendingInvites;
  }

  const snapshot = await fetchSupabaseSnapshot();
  return snapshot.pendingInvites;
}

export async function listNotificationEvents() {
  if (!isSupabaseConfigured) {
    return demoState.notificationEvents;
  }

  const snapshot = await fetchSupabaseSnapshot();
  return snapshot.notificationEvents;
}

export async function listTeeTimes(range?: TeeTimeRange) {
  if (!isSupabaseConfigured) {
    return buildAllTeeTimeViews(demoState, range);
  }

  const snapshot = await fetchSupabaseSnapshot(range);
  return buildAllTeeTimeViews(snapshot, range);
}

export async function getTeeTime(teeTimeId: string) {
  if (!isSupabaseConfigured) {
    const teeTime = demoState.teeTimes.find((entry) => entry.id === teeTimeId);
    return teeTime ? buildTeeTimeView(demoState, teeTime) : null;
  }

  const snapshot = await fetchSupabaseSnapshot();
  const teeTime = snapshot.teeTimes.find((entry) => entry.id === teeTimeId);
  return teeTime ? buildTeeTimeView(snapshot, teeTime) : null;
}

export async function createTeeTime(member: Member, input: CreateTeeTimeInput) {
  return isDemoMode
    ? createTeeTimeInDemo(member, input)
    : createTeeTimeInSupabase(member, input);
}

export async function joinBookedSeats(input: JoinSeatsInput): Promise<BookingResult> {
  if (!isSupabaseConfigured) {
    const teeTime = demoState.teeTimes.find((entry) => entry.id === input.teeTimeId);

    if (!teeTime) {
      throw new Error("Tee time not found.");
    }

    const currentSeats = memberSeatCount(demoState, teeTime.id, input.memberId);

    if (currentSeats + input.seatCount > 4) {
      throw new Error("Members can only hold up to four seats per tee time.");
    }

    const availableSeats = Math.max(teeTime.capacity - getBookedCount(demoState, teeTime.id), 0);

    if (input.seatCount > availableSeats) {
      throw new Error("Not enough open seats are available.");
    }

    const bookedSeats = insertReservationWithSeats(demoState, {
      ...input,
      status: "booked",
    });

    return {
      teeTime: buildTeeTimeView(demoState, teeTime),
      bookedSeats,
      waitlistedSeats: [],
    };
  }

  const client = await createSupabaseServerClient();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await client.rpc("join_tee_time_seats", {
    p_tee_time_id: input.teeTimeId,
    p_booked_by: input.memberId,
    p_guest_names: input.guestNames,
    p_seat_count: input.seatCount,
  });

  if (error) {
    throw new Error(error.message);
  }

  const teeTime = await getTeeTime(input.teeTimeId);

  if (!teeTime) {
    throw new Error("Updated tee time could not be loaded.");
  }

  const bookedSeatIds = Array.isArray(data?.booked_seat_ids) ? data.booked_seat_ids : [];

  return {
    teeTime,
    bookedSeats: teeTime.bookedSeats.filter((seat) => bookedSeatIds.includes(seat.id)),
    waitlistedSeats: [],
  };
}

export async function joinWaitlist(input: JoinSeatsInput): Promise<BookingResult> {
  if (!isSupabaseConfigured) {
    const teeTime = demoState.teeTimes.find((entry) => entry.id === input.teeTimeId);

    if (!teeTime) {
      throw new Error("Tee time not found.");
    }

    const currentSeats = memberSeatCount(demoState, teeTime.id, input.memberId);

    if (currentSeats + input.seatCount > 4) {
      throw new Error("Members can only hold up to four seats per tee time.");
    }

    const waitlistedSeats = insertReservationWithSeats(demoState, {
      ...input,
      status: "waitlisted",
    });

    return {
      teeTime: buildTeeTimeView(demoState, teeTime),
      bookedSeats: [],
      waitlistedSeats,
    };
  }

  const client = await createSupabaseServerClient();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await client.rpc("join_waitlist_seats", {
    p_tee_time_id: input.teeTimeId,
    p_booked_by: input.memberId,
    p_guest_names: input.guestNames,
    p_seat_count: input.seatCount,
  });

  if (error) {
    throw new Error(error.message);
  }

  const teeTime = await getTeeTime(input.teeTimeId);

  if (!teeTime) {
    throw new Error("Updated tee time could not be loaded.");
  }

  const waitlistedSeatIds = Array.isArray(data?.waitlisted_seat_ids)
    ? data.waitlisted_seat_ids
    : [];

  return {
    teeTime,
    bookedSeats: [],
    waitlistedSeats: teeTime.waitlistSeats.filter((seat) =>
      waitlistedSeatIds.includes(seat.id),
    ),
  };
}

export async function updateGuestName(input: UpdateGuestNameInput) {
  if (!isSupabaseConfigured) {
    const seat = demoState.seats.find((entry) => entry.id === input.seatId);

    if (!seat || seat.seatType !== "guest") {
      throw new Error("Guest seat not found.");
    }

    const reservation = demoState.reservations.find(
      (entry) => entry.id === seat.reservationId,
    );

    if (!reservation || reservation.bookedBy !== input.memberId) {
      throw new Error("You can only edit your own guest seats.");
    }

    seat.guestName = input.guestName;
    const teeTime = demoState.teeTimes.find((entry) => entry.id === seat.teeTimeId);

    if (!teeTime) {
      throw new Error("Tee time not found.");
    }

    return buildTeeTimeView(demoState, teeTime);
  }

  const client = await createSupabaseServerClient();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await client.rpc("update_guest_name", {
    p_seat_id: input.seatId,
    p_booked_by: input.memberId,
    p_guest_name: input.guestName,
  });

  if (error) {
    throw new Error(error.message);
  }

  const teeTimeIdResult = await client
    .from("reservation_seats")
    .select("tee_time_id")
    .eq("id", input.seatId)
    .single();

  const teeTimeId = teeTimeIdResult.data?.tee_time_id;

  if (!teeTimeId) {
    throw new Error("Updated tee time could not be located.");
  }

  const teeTime = await getTeeTime(teeTimeId);

  if (!teeTime) {
    throw new Error("Updated tee time could not be loaded.");
  }

  return teeTime;
}

export async function cancelSeats(input: CancelSeatsInput): Promise<CancellationResult> {
  if (!isSupabaseConfigured) {
    const teeTime = demoState.teeTimes.find((entry) => entry.id === input.teeTimeId);

    if (!teeTime) {
      throw new Error("Tee time not found.");
    }

    const reservationMap = getReservationMap(demoState);
    const memberMap = getMemberMap(demoState);

    const targetSeats = demoState.seats.filter((seat) => input.seatIds.includes(seat.id));
    const bookedSeatReleaseCount = targetSeats.filter((seat) => seat.status === "booked").length;

    const canceledSeats = targetSeats.map((seat) => {
      const reservation = reservationMap.get(seat.reservationId);
      const member = reservation ? memberMap.get(reservation.bookedBy) : null;

      if (!reservation || reservation.bookedBy !== input.memberId || !member) {
        throw new Error("You can only cancel your own seats.");
      }

      seat.status = "canceled";
      seat.waitlistPosition = null;

      ensureReservationStatus(demoState, seat.reservationId);
      return toSeatView(seat, reservation, member);
    });

    const promotedSeats = promoteFromWaitlist(demoState, teeTime.id, bookedSeatReleaseCount);

    normalizeWaitlist(demoState, teeTime.id);

    return {
      teeTime: buildTeeTimeView(demoState, teeTime),
      promotedSeats,
      canceledSeats,
    };
  }

  const client = await createSupabaseServerClient();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await client.rpc("cancel_reservation_seats", {
    p_tee_time_id: input.teeTimeId,
    p_booked_by: input.memberId,
    p_seat_ids: input.seatIds,
  });

  if (error) {
    throw new Error(error.message);
  }

  const teeTime = await getTeeTime(input.teeTimeId);

  if (!teeTime) {
    throw new Error("Updated tee time could not be loaded.");
  }

  const promotedSeatIds = Array.isArray(data?.promoted_seat_ids) ? data.promoted_seat_ids : [];
  const canceledSeatIds = Array.isArray(data?.canceled_seat_ids) ? data.canceled_seat_ids : [];

  return {
    teeTime,
    promotedSeats: teeTime.bookedSeats.filter((seat) => promotedSeatIds.includes(seat.id)),
    canceledSeats: [...teeTime.bookedSeats, ...teeTime.waitlistSeats].filter((seat) =>
      canceledSeatIds.includes(seat.id),
    ),
  };
}

export async function updateMemberProfile(input: UpdateMemberProfileInput) {
  if (!isSupabaseConfigured) {
    const member = demoState.members.find((entry) => entry.id === input.memberId);

    if (!member) {
      throw new Error("Member not found.");
    }

    member.displayName = input.displayName;
    member.phone = input.phone;
    member.smsOptIn = input.smsOptIn;

    return member;
  }

  const client = await createSupabaseServerClient();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await client
    .from("members")
    .update({
      display_name: input.displayName,
      phone: input.phone,
      sms_opt_in: input.smsOptIn,
    })
    .eq("id", input.memberId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to update your profile.");
  }

  return {
    id: data.id,
    email: data.email,
    displayName: data.display_name,
    phone: data.phone,
    smsOptIn: data.sms_opt_in,
    role: data.role,
  } satisfies Member;
}

export async function createInvite(input: CreateInviteInput) {
  if (!isSupabaseConfigured) {
    const invite: PendingInvite = {
      id: createId("invite"),
      email: input.email,
      displayName: input.displayName,
      role: input.role,
      invitedBy: input.invitedBy,
      createdAt: new Date().toISOString(),
      status: "sent",
    };

    demoState.pendingInvites.unshift(invite);
    return invite;
  }

  const adminClient = createSupabaseAdminClient();

  if (!adminClient) {
    throw new Error("Supabase service role is required to send invites.");
  }

  const inviteResult = await adminClient.auth.admin.inviteUserByEmail(input.email, {
    redirectTo: `${env.siteUrl}/login`,
    data: {
      display_name: input.displayName,
      role: input.role,
    },
  });

  if (inviteResult.error) {
    throw new Error(inviteResult.error.message);
  }

  const invitedUser = inviteResult.data.user;

  if (invitedUser?.id) {
    await adminClient.from("members").upsert({
      id: invitedUser.id,
      email: input.email,
      display_name: input.displayName,
      phone: null,
      sms_opt_in: false,
      role: input.role,
    });
  }

  const { data, error } = await adminClient
    .from("pending_invites")
    .insert({
      email: input.email,
      display_name: input.displayName,
      role: input.role,
      invited_by: input.invitedBy,
      status: "sent",
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to record invite.");
  }

  return {
    id: data.id,
    email: data.email,
    displayName: data.display_name,
    role: data.role,
    invitedBy: data.invited_by,
    createdAt: data.created_at,
    status: data.status,
  } satisfies PendingInvite;
}

export async function recordNotification(
  event: Omit<NotificationEvent, "id">,
): Promise<void> {
  if (!isSupabaseConfigured) {
    demoState.notificationEvents.unshift({
      id: createId("notification"),
      ...event,
    });
    return;
  }

  await recordNotificationInSupabase(event);
}
