export type MemberRole = "admin" | "member";

export type TeeTimeStatus = "scheduled" | "completed" | "canceled";

export type ReservationStatus = "active" | "canceled";

export type SeatStatus = "booked" | "waitlisted" | "canceled";

export type SeatType = "self" | "guest";

export type NotificationType =
  | "tee_time_created"
  | "booking_confirmed"
  | "booking_canceled"
  | "waitlist_joined"
  | "waitlist_promoted"
  | "invite_sent";

export type NotificationChannel = "email" | "sms";

export type DeliveryStatus = "pending" | "sent" | "skipped" | "failed";

export type Member = {
  id: string;
  email: string;
  displayName: string;
  phone: string | null;
  smsOptIn: boolean;
  role: MemberRole;
};

export type TeeTime = {
  id: string;
  courseName: string;
  startAt: string;
  createdBy: string;
  notes: string | null;
  capacity: number;
  status: TeeTimeStatus;
};

export type Reservation = {
  id: string;
  teeTimeId: string;
  bookedBy: string;
  status: ReservationStatus;
  createdAt: string;
};

export type ReservationSeat = {
  id: string;
  reservationId: string;
  teeTimeId: string;
  seatType: SeatType;
  guestName: string | null;
  status: SeatStatus;
  waitlistPosition: number | null;
  promotedAt: string | null;
};

export type NotificationEvent = {
  id: string;
  memberId: string;
  teeTimeId: string | null;
  type: NotificationType;
  channel: NotificationChannel;
  sentAt: string;
  deliveryStatus: DeliveryStatus;
  message: string;
};

export type PendingInvite = {
  id: string;
  email: string;
  displayName: string;
  role: MemberRole;
  invitedBy: string;
  createdAt: string;
  status: "sent" | "accepted";
};

export type SeatView = ReservationSeat & {
  bookedBy: string;
  bookedByName: string;
  bookedByEmail: string;
  memberPhone: string | null;
  memberSmsOptIn: boolean;
  reservationCreatedAt: string;
  label: string;
};

export type TeeTimeView = TeeTime & {
  creatorName: string;
  bookedSeats: SeatView[];
  waitlistSeats: SeatView[];
  openSeatCount: number;
  bookedSeatCount: number;
  waitlistCount: number;
};

export type AppSnapshot = {
  members: Member[];
  teeTimes: TeeTime[];
  reservations: Reservation[];
  seats: ReservationSeat[];
  notificationEvents: NotificationEvent[];
  pendingInvites: PendingInvite[];
};

export type CreateTeeTimeInput = {
  courseName: string;
  startAt: string;
  notes?: string;
};

export type JoinSeatsInput = {
  teeTimeId: string;
  memberId: string;
  seatCount: number;
  guestNames: string[];
};

export type UpdateGuestNameInput = {
  seatId: string;
  memberId: string;
  guestName: string;
};

export type CancelSeatsInput = {
  teeTimeId: string;
  memberId: string;
  seatIds: string[];
};

export type UpdateMemberProfileInput = {
  memberId: string;
  displayName: string;
  phone: string | null;
  smsOptIn: boolean;
};

export type CreateInviteInput = {
  email: string;
  displayName: string;
  role: MemberRole;
  invitedBy: string;
};

