import Link from "next/link";

import { getModeLabel } from "@/lib/auth";
import type { Member } from "@/lib/types";

export function AppShell({
  member,
  children,
  signOutAction,
}: {
  member: Member;
  children: React.ReactNode;
  signOutAction: (formData: FormData) => Promise<void>;
}) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(180,228,196,0.14),_transparent_35%),linear-gradient(180deg,_#0c1b17_0%,_#08100e_45%,_#051311_100%)] text-stone-100">
      <header className="border-b border-white/10 bg-black/20 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <Link href="/dashboard" className="font-serif text-2xl tracking-wide text-white">
              Fairway Friends
            </Link>
            <p className="text-xs uppercase tracking-[0.3em] text-stone-400">
              {getModeLabel()}
            </p>
          </div>
          <nav className="hidden items-center gap-4 text-sm text-stone-300 md:flex">
            <Link href="/dashboard" className="transition hover:text-white">
              Schedule
            </Link>
            <Link href="/calendar" className="transition hover:text-white">
              Calendar
            </Link>
            <Link href="/tee-times/new" className="transition hover:text-white">
              New tee time
            </Link>
            <Link href="/profile" className="transition hover:text-white">
              Profile
            </Link>
            {member.role === "admin" ? (
              <Link href="/admin/invites" className="transition hover:text-white">
                Invites
              </Link>
            ) : null}
          </nav>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-white">{member.displayName}</p>
              <p className="text-xs uppercase tracking-[0.2em] text-stone-400">
                {member.role}
              </p>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                className="rounded-full border border-white/15 px-3 py-2 text-sm text-stone-200 transition hover:border-white/30 hover:text-white"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}

