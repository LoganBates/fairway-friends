import {
  cancelSeats,
  createInvite,
  createTeeTime,
  joinBookedSeats,
  joinWaitlist,
  updateGuestName,
  updateMemberProfile,
} from "@/lib/repository";
import {
  notifyBookingCanceled,
  notifyBookingConfirmed,
  notifyInvite,
  notifyTeeTimeCreated,
  notifyWaitlistJoined,
  notifyWaitlistPromotions,
} from "@/lib/notifications";
import type {
  CancelSeatsInput,
  CreateInviteInput,
  CreateTeeTimeInput,
  JoinSeatsInput,
  Member,
  UpdateGuestNameInput,
  UpdateMemberProfileInput,
} from "@/lib/types";

export async function createTeeTimeFlow(member: Member, input: CreateTeeTimeInput) {
  const teeTime = await createTeeTime(member, input);
  await notifyTeeTimeCreated(teeTime, member);
  return teeTime;
}

export async function joinBookedSeatsFlow(member: Member, input: JoinSeatsInput) {
  const result = await joinBookedSeats(input);
  await notifyBookingConfirmed(result.teeTime, member, result.bookedSeats.length);
  return result;
}

export async function joinWaitlistFlow(member: Member, input: JoinSeatsInput) {
  const result = await joinWaitlist(input);
  await notifyWaitlistJoined(result.teeTime, member, result.waitlistedSeats.length);
  return result;
}

export async function updateGuestNameFlow(input: UpdateGuestNameInput) {
  return updateGuestName(input);
}

export async function cancelSeatsFlow(member: Member, input: CancelSeatsInput) {
  const result = await cancelSeats(input);

  await notifyBookingCanceled(result.teeTime, member, result.canceledSeats.length);

  if (result.promotedSeats.length > 0) {
    await notifyWaitlistPromotions(
      result.teeTime,
      result.promotedSeats.map((seat) => seat.bookedBy),
    );
  }

  return result;
}

export async function updateMemberProfileFlow(input: UpdateMemberProfileInput) {
  return updateMemberProfile(input);
}

export async function createInviteFlow(member: Member, input: CreateInviteInput) {
  const invite = await createInvite(input);
  await notifyInvite(member, invite.email);
  return invite;
}
