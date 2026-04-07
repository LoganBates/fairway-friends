import { redirect } from "next/navigation";

import { isDemoMode } from "@/lib/env";
import { getCurrentMember } from "@/lib/repository";

export async function getViewer() {
  return getCurrentMember();
}

export async function requireViewer() {
  const member = await getCurrentMember();

  if (!member) {
    redirect("/login");
  }

  return member;
}

export async function requireAdmin() {
  const member = await requireViewer();

  if (member.role !== "admin") {
    redirect("/dashboard");
  }

  return member;
}

export function getModeLabel() {
  return isDemoMode ? "Demo mode" : "Live mode";
}

