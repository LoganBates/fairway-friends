import { addDays, addHours, startOfDay } from "date-fns";

import type { AppSnapshot, Member, Reservation, ReservationSeat, TeeTime } from "@/lib/types";

const now = startOfDay(new Date());

const members: Member[] = [
  {
    id: "member-admin",
    email: "logan@example.com",
    displayName: "Logan",
    phone: "+13035550100",
    smsOptIn: true,
    role: "admin",
  },
  {
    id: "member-noah",
    email: "noah@example.com",
    displayName: "Noah",
    phone: "+13035550101",
    smsOptIn: true,
    role: "member",
  },
  {
    id: "member-owen",
    email: "owen@example.com",
    displayName: "Owen",
    phone: null,
    smsOptIn: false,
    role: "member",
  },
  {
    id: "member-sam",
    email: "sam@example.com",
    displayName: "Sam",
    phone: "+13035550103",
    smsOptIn: true,
    role: "member",
  },
  {
    id: "member-luca",
    email: "luca@example.com",
    displayName: "Luca",
    phone: "+13035550104",
    smsOptIn: false,
    role: "member",
  },
];

const teeTimes: TeeTime[] = [
  {
    id: "tee-saturday",
    courseName: "Willow Creek",
    startAt: addHours(addDays(now, 2), 8).toISOString(),
    createdBy: "member-admin",
    notes: "Front 9 and breakfast after.",
    capacity: 4,
    status: "scheduled",
  },
  {
    id: "tee-tuesday",
    courseName: "CommonGround",
    startAt: addHours(addDays(now, 5), 17).toISOString(),
    createdBy: "member-noah",
    notes: "Twilight round.",
    capacity: 4,
    status: "scheduled",
  },
  {
    id: "tee-sunday",
    courseName: "Green Valley Ranch",
    startAt: addHours(addDays(now, 9), 9).toISOString(),
    createdBy: "member-owen",
    notes: "Need one cart rider.",
    capacity: 4,
    status: "scheduled",
  },
];

const reservations: Reservation[] = [
  {
    id: "reservation-1",
    teeTimeId: "tee-saturday",
    bookedBy: "member-admin",
    status: "active",
    createdAt: addDays(now, -1).toISOString(),
  },
  {
    id: "reservation-2",
    teeTimeId: "tee-saturday",
    bookedBy: "member-noah",
    status: "active",
    createdAt: addDays(now, -1).toISOString(),
  },
  {
    id: "reservation-3",
    teeTimeId: "tee-saturday",
    bookedBy: "member-sam",
    status: "active",
    createdAt: addDays(now, -1).toISOString(),
  },
  {
    id: "reservation-4",
    teeTimeId: "tee-saturday",
    bookedBy: "member-luca",
    status: "active",
    createdAt: addDays(now, -1).toISOString(),
  },
  {
    id: "reservation-5",
    teeTimeId: "tee-tuesday",
    bookedBy: "member-noah",
    status: "active",
    createdAt: addDays(now, -2).toISOString(),
  },
  {
    id: "reservation-6",
    teeTimeId: "tee-tuesday",
    bookedBy: "member-owen",
    status: "active",
    createdAt: addDays(now, -2).toISOString(),
  },
];

const seats: ReservationSeat[] = [
  {
    id: "seat-1",
    reservationId: "reservation-1",
    teeTimeId: "tee-saturday",
    seatType: "self",
    guestName: null,
    status: "booked",
    waitlistPosition: null,
    promotedAt: null,
  },
  {
    id: "seat-2",
    reservationId: "reservation-2",
    teeTimeId: "tee-saturday",
    seatType: "self",
    guestName: null,
    status: "booked",
    waitlistPosition: null,
    promotedAt: null,
  },
  {
    id: "seat-3",
    reservationId: "reservation-3",
    teeTimeId: "tee-saturday",
    seatType: "self",
    guestName: null,
    status: "booked",
    waitlistPosition: null,
    promotedAt: null,
  },
  {
    id: "seat-4",
    reservationId: "reservation-4",
    teeTimeId: "tee-saturday",
    seatType: "self",
    guestName: null,
    status: "waitlisted",
    waitlistPosition: 1,
    promotedAt: null,
  },
  {
    id: "seat-5",
    reservationId: "reservation-5",
    teeTimeId: "tee-tuesday",
    seatType: "self",
    guestName: null,
    status: "booked",
    waitlistPosition: null,
    promotedAt: null,
  },
  {
    id: "seat-6",
    reservationId: "reservation-5",
    teeTimeId: "tee-tuesday",
    seatType: "guest",
    guestName: "Cole",
    status: "booked",
    waitlistPosition: null,
    promotedAt: null,
  },
  {
    id: "seat-7",
    reservationId: "reservation-6",
    teeTimeId: "tee-sunday",
    seatType: "self",
    guestName: null,
    status: "booked",
    waitlistPosition: null,
    promotedAt: null,
  },
];

export function createDemoSnapshot(): AppSnapshot {
  return {
    members: structuredClone(members),
    teeTimes: structuredClone(teeTimes),
    reservations: structuredClone(reservations),
    seats: structuredClone(seats),
    notificationEvents: [],
    pendingInvites: [],
  };
}

