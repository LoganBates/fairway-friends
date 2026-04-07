"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildRedirectUrl } from "@/lib/utils";
import { isDemoMode } from "@/lib/env";
import { requireAdmin, requireViewer } from "@/lib/auth";
import {
  cancelSeatsFlow,
  createInviteFlow,
  createTeeTimeFlow,
  joinBookedSeatsFlow,
  joinWaitlistFlow,
  updateGuestNameFlow,
  updateMemberProfileFlow,
} from "@/lib/service";

const createTeeTimeSchema = z.object({
  courseName: z.string().min(2).max(80),
  startAt: z.string().min(1),
  notes: z.string().max(300).optional(),
});

const joinSchema = z.object({
  teeTimeId: z.string().min(1),
  seatCount: z.coerce.number().int().min(1).max(4),
  redirectTo: z.string().min(1),
});

const updateGuestSchema = z.object({
  seatId: z.string().min(1),
  guestName: z.string().min(1).max(60),
  redirectTo: z.string().min(1),
});

const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(60),
  phone: z.string().max(25).optional(),
  smsOptIn: z.boolean(),
});

const inviteSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(2).max(60),
  role: z.enum(["admin", "member"]),
});

function getGuestNames(formData: FormData, seatCount: number) {
  return Array.from({ length: Math.max(seatCount - 1, 0) }, (_, index) => {
    const value = formData.get(`guestName${index + 1}`);
    return typeof value === "string" ? value.trim() : "";
  }).filter((value) => value.length > 0);
}

function redirectWithMessage(
  pathname: string,
  type: "message" | "error",
  message: string,
): never {
  redirect(
    buildRedirectUrl(pathname, {
      [type]: message,
    }),
  );
}

export async function signInAction(formData: FormData) {
  if (isDemoMode) {
    redirect("/dashboard");
  }

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const client = await createSupabaseServerClient();

  if (!client) {
    redirectWithMessage("/login", "error", "Supabase is not configured.");
  }

  const { error } = await client.auth.signInWithPassword({ email, password });

  if (error) {
    redirectWithMessage("/login", "error", error.message);
  }

  redirect("/dashboard");
}

export async function signOutAction() {
  const client = await createSupabaseServerClient();

  if (client) {
    await client.auth.signOut();
  }

  redirect("/");
}

export async function createTeeTimeAction(formData: FormData) {
  const member = await requireViewer();
  const parsed = createTeeTimeSchema.safeParse({
    courseName: formData.get("courseName"),
    startAt: formData.get("startAt"),
    notes: formData.get("notes"),
  });

  if (!parsed.success) {
    redirectWithMessage("/tee-times/new", "error", parsed.error.issues[0]?.message ?? "Invalid tee time.");
  }

  try {
    const teeTime = await createTeeTimeFlow(member, parsed.data);
    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    redirect(`/tee-times/${teeTime.id}?message=Tee+time+created`);
  } catch (error) {
    redirectWithMessage(
      "/tee-times/new",
      "error",
      error instanceof Error ? error.message : "Unable to create the tee time.",
    );
  }
}

export async function joinTeeTimeAction(formData: FormData) {
  const member = await requireViewer();
  const parsed = joinSchema.safeParse({
    teeTimeId: formData.get("teeTimeId"),
    seatCount: formData.get("seatCount"),
    redirectTo: formData.get("redirectTo"),
  });

  if (!parsed.success) {
    redirectWithMessage("/dashboard", "error", "Invalid booking request.");
  }

  try {
    const result = await joinBookedSeatsFlow(member, {
      teeTimeId: parsed.data.teeTimeId,
      memberId: member.id,
      seatCount: parsed.data.seatCount,
      guestNames: getGuestNames(formData, parsed.data.seatCount),
    });

    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    revalidatePath(`/tee-times/${result.teeTime.id}`);
    redirectWithMessage(parsed.data.redirectTo, "message", "Seats booked.");
  } catch (error) {
    redirectWithMessage(
      parsed.data.redirectTo,
      "error",
      error instanceof Error ? error.message : "Unable to book seats.",
    );
  }
}

export async function joinWaitlistAction(formData: FormData) {
  const member = await requireViewer();
  const parsed = joinSchema.safeParse({
    teeTimeId: formData.get("teeTimeId"),
    seatCount: formData.get("seatCount"),
    redirectTo: formData.get("redirectTo"),
  });

  if (!parsed.success) {
    redirectWithMessage("/dashboard", "error", "Invalid waitlist request.");
  }

  try {
    const result = await joinWaitlistFlow(member, {
      teeTimeId: parsed.data.teeTimeId,
      memberId: member.id,
      seatCount: parsed.data.seatCount,
      guestNames: getGuestNames(formData, parsed.data.seatCount),
    });

    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    revalidatePath(`/tee-times/${result.teeTime.id}`);
    redirectWithMessage(parsed.data.redirectTo, "message", "Added to the waitlist.");
  } catch (error) {
    redirectWithMessage(
      parsed.data.redirectTo,
      "error",
      error instanceof Error ? error.message : "Unable to join the waitlist.",
    );
  }
}

export async function updateGuestNameAction(formData: FormData) {
  const member = await requireViewer();
  const parsed = updateGuestSchema.safeParse({
    seatId: formData.get("seatId"),
    guestName: formData.get("guestName"),
    redirectTo: formData.get("redirectTo"),
  });

  if (!parsed.success) {
    redirectWithMessage("/dashboard", "error", "Invalid guest update.");
  }

  try {
    await updateGuestNameFlow({
      seatId: parsed.data.seatId,
      memberId: member.id,
      guestName: parsed.data.guestName,
    });

    revalidatePath(parsed.data.redirectTo);
    redirectWithMessage(parsed.data.redirectTo, "message", "Guest name updated.");
  } catch (error) {
    redirectWithMessage(
      parsed.data.redirectTo,
      "error",
      error instanceof Error ? error.message : "Unable to update the guest name.",
    );
  }
}

export async function cancelSeatsAction(formData: FormData) {
  const member = await requireViewer();
  const teeTimeId = String(formData.get("teeTimeId") ?? "");
  const redirectTo = String(formData.get("redirectTo") ?? "/dashboard");
  const seatIds = formData
    .getAll("seatIds")
    .map((value) => (typeof value === "string" ? value : ""))
    .filter(Boolean);

  if (!teeTimeId || seatIds.length === 0) {
    redirectWithMessage(redirectTo, "error", "Select at least one seat to release.");
  }

  try {
    await cancelSeatsFlow(member, {
      teeTimeId,
      memberId: member.id,
      seatIds,
    });

    revalidatePath("/dashboard");
    revalidatePath("/calendar");
    revalidatePath(redirectTo);
    redirectWithMessage(redirectTo, "message", "Seat release saved.");
  } catch (error) {
    redirectWithMessage(
      redirectTo,
      "error",
      error instanceof Error ? error.message : "Unable to release seats.",
    );
  }
}

export async function updateProfileAction(formData: FormData) {
  const member = await requireViewer();
  const parsed = updateProfileSchema.safeParse({
    displayName: formData.get("displayName"),
    phone: formData.get("phone"),
    smsOptIn: formData.get("smsOptIn") === "on",
  });

  if (!parsed.success) {
    redirectWithMessage("/profile", "error", "Invalid profile details.");
  }

  try {
    await updateMemberProfileFlow({
      memberId: member.id,
      displayName: parsed.data.displayName,
      phone: parsed.data.phone?.trim() || null,
      smsOptIn: parsed.data.smsOptIn,
    });

    revalidatePath("/profile");
    redirectWithMessage("/profile", "message", "Profile updated.");
  } catch (error) {
    redirectWithMessage(
      "/profile",
      "error",
      error instanceof Error ? error.message : "Unable to update profile.",
    );
  }
}

export async function createInviteAction(formData: FormData) {
  const member = await requireAdmin();
  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    displayName: formData.get("displayName"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    redirectWithMessage("/admin/invites", "error", "Invite details are incomplete.");
  }

  try {
    await createInviteFlow(member, {
      ...parsed.data,
      invitedBy: member.id,
    });

    revalidatePath("/admin/invites");
    redirectWithMessage("/admin/invites", "message", "Invite sent.");
  } catch (error) {
    redirectWithMessage(
      "/admin/invites",
      "error",
      error instanceof Error ? error.message : "Unable to send the invite.",
    );
  }
}
