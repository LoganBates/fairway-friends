import { createInviteAction } from "@/app/actions";
import { FlashBanner } from "@/components/flash-banner";
import { requireAdmin } from "@/lib/auth";
import { listPendingInvites } from "@/lib/repository";

type InvitePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminInvitesPage({ searchParams }: InvitePageProps) {
  const [viewer, invites, params] = await Promise.all([
    requireAdmin(),
    listPendingInvites(),
    searchParams,
  ]);

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="grid gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Admin</p>
          <h1 className="mt-2 font-serif text-4xl text-white">Invite the group.</h1>
          <p className="mt-4 text-base leading-7 text-stone-300">
            Send email invites for golfers who should have access to the shared schedule. {viewer.displayName}
            , this panel is only visible to admins.
          </p>
        </div>
        <FlashBanner message={typeof params.message === "string" ? params.message : null} />
        <FlashBanner
          message={typeof params.error === "string" ? params.error : null}
          tone="error"
        />
        <form
          action={createInviteAction}
          className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6"
        >
          <div className="grid gap-5">
            <label className="grid gap-2 text-sm text-stone-300">
              Email
              <input
                type="email"
                name="email"
                required
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white"
              />
            </label>
            <label className="grid gap-2 text-sm text-stone-300">
              Display name
              <input
                type="text"
                name="displayName"
                required
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white"
              />
            </label>
            <label className="grid gap-2 text-sm text-stone-300">
              Role
              <select
                name="role"
                defaultValue="member"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </label>
          </div>
          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              className="rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#09110d] transition hover:bg-[#dcc995]"
            >
              Send invite
            </button>
          </div>
        </form>
      </div>
      <section className="rounded-[2rem] border border-white/10 bg-black/25 p-6">
        <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Recent invites</p>
        <div className="mt-5 grid gap-3">
          {invites.length > 0 ? (
            invites.map((invite) => (
              <div
                key={invite.id}
                className="rounded-3xl border border-white/8 bg-white/[0.03] px-4 py-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-white">{invite.displayName}</p>
                    <p className="text-sm text-stone-400">{invite.email}</p>
                  </div>
                  <span className="text-xs uppercase tracking-[0.25em] text-stone-500">
                    {invite.status}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-sm text-stone-500">
              No invites have been sent yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

