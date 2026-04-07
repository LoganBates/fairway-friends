import { Resend } from "resend";
import twilio from "twilio";

import { env, isEmailConfigured, isSmsConfigured } from "@/lib/env";
import { listMembers, recordNotification } from "@/lib/repository";
import type { Member, TeeTimeView } from "@/lib/types";

function getTeeTimeLabel(teeTime: TeeTimeView) {
  return `${teeTime.courseName} on ${new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(teeTime.startAt))}`;
}

async function sendEmail(to: string, subject: string, text: string) {
  if (!isEmailConfigured) {
    return "skipped" as const;
  }

  const resend = new Resend(env.resendApiKey);
  await resend.emails.send({
    from: env.resendFromEmail,
    to,
    subject,
    text,
  });

  return "sent" as const;
}

async function sendSms(to: string, body: string) {
  if (!isSmsConfigured) {
    return "skipped" as const;
  }

  const client = twilio(env.twilioAccountSid, env.twilioAuthToken);
  await client.messages.create({
    from: env.twilioPhoneNumber,
    to,
    body,
  });

  return "sent" as const;
}

async function notifyMember(
  member: Member,
  teeTime: TeeTimeView | null,
  type:
    | "tee_time_created"
    | "booking_confirmed"
    | "booking_canceled"
    | "waitlist_joined"
    | "waitlist_promoted"
    | "invite_sent",
  subject: string,
  body: string,
) {
  const sentAt = new Date().toISOString();

  try {
    const emailStatus = await sendEmail(member.email, subject, body);
    await recordNotification({
      memberId: member.id,
      teeTimeId: teeTime?.id ?? null,
      type,
      channel: "email",
      sentAt,
      deliveryStatus: emailStatus,
      message: body,
    });
  } catch {
    await recordNotification({
      memberId: member.id,
      teeTimeId: teeTime?.id ?? null,
      type,
      channel: "email",
      sentAt,
      deliveryStatus: "failed",
      message: body,
    });
  }

  if (!member.phone || !member.smsOptIn) {
    await recordNotification({
      memberId: member.id,
      teeTimeId: teeTime?.id ?? null,
      type,
      channel: "sms",
      sentAt,
      deliveryStatus: "skipped",
      message: body,
    });
    return;
  }

  try {
    const smsStatus = await sendSms(member.phone, body);
    await recordNotification({
      memberId: member.id,
      teeTimeId: teeTime?.id ?? null,
      type,
      channel: "sms",
      sentAt,
      deliveryStatus: smsStatus,
      message: body,
    });
  } catch {
    await recordNotification({
      memberId: member.id,
      teeTimeId: teeTime?.id ?? null,
      type,
      channel: "sms",
      sentAt,
      deliveryStatus: "failed",
      message: body,
    });
  }
}

export async function notifyTeeTimeCreated(teeTime: TeeTimeView, actor: Member) {
  const members = await listMembers();
  const body = `${actor.displayName} opened a tee time for ${getTeeTimeLabel(
    teeTime,
  )}. ${teeTime.openSeatCount} seat(s) are open right now.`;

  await Promise.all(
    members.map((member) =>
      notifyMember(member, teeTime, "tee_time_created", "New tee time posted", body),
    ),
  );
}

export async function notifyBookingConfirmed(
  teeTime: TeeTimeView,
  member: Member,
  seatCount: number,
) {
  await notifyMember(
    member,
    teeTime,
    "booking_confirmed",
    "Booking confirmed",
    `You locked in ${seatCount} seat(s) for ${getTeeTimeLabel(teeTime)}.`,
  );
}

export async function notifyWaitlistJoined(
  teeTime: TeeTimeView,
  member: Member,
  seatCount: number,
) {
  await notifyMember(
    member,
    teeTime,
    "waitlist_joined",
    "Waitlist confirmed",
    `You joined the waitlist for ${seatCount} seat(s) at ${getTeeTimeLabel(teeTime)}.`,
  );
}

export async function notifyBookingCanceled(
  teeTime: TeeTimeView,
  member: Member,
  seatCount: number,
) {
  await notifyMember(
    member,
    teeTime,
    "booking_canceled",
    "Seats released",
    `You released ${seatCount} seat(s) for ${getTeeTimeLabel(teeTime)}.`,
  );
}

export async function notifyWaitlistPromotions(teeTime: TeeTimeView, seats: string[]) {
  const members = await listMembers();
  const seatCounts = seats.reduce<Record<string, number>>((counts, memberId) => {
    counts[memberId] = (counts[memberId] ?? 0) + 1;
    return counts;
  }, {});

  await Promise.all(
    Object.entries(seatCounts).map(async ([memberId, count]) => {
      const member = members.find((entry) => entry.id === memberId);

      if (!member) {
        return;
      }

      await notifyMember(
        member,
        teeTime,
        "waitlist_promoted",
        "A seat opened up",
        `${count} waitlisted seat(s) cleared into the tee time at ${getTeeTimeLabel(
          teeTime,
        )}.`,
      );
    }),
  );
}

export async function notifyInvite(member: Member, email: string) {
  await notifyMember(
    member,
    null,
    "invite_sent",
    "Member invite sent",
    `An invite for ${email} was sent from Fairway Friends.`,
  );
}

