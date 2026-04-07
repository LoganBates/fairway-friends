import { updateProfileAction } from "@/app/actions";
import { FlashBanner } from "@/components/flash-banner";
import { requireViewer } from "@/lib/auth";

type ProfilePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const [member, params] = await Promise.all([requireViewer(), searchParams]);

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6">
      <div>
        <p className="text-xs uppercase tracking-[0.35em] text-stone-400">Profile</p>
        <h1 className="mt-2 font-serif text-4xl text-white">Notification preferences and member info.</h1>
      </div>
      <FlashBanner message={typeof params.message === "string" ? params.message : null} />
      <FlashBanner
        message={typeof params.error === "string" ? params.error : null}
        tone="error"
      />
      <form
        action={updateProfileAction}
        className="rounded-[2rem] border border-white/10 bg-white/[0.05] p-6"
      >
        <div className="grid gap-5">
          <label className="grid gap-2 text-sm text-stone-300">
            Display name
            <input
              type="text"
              name="displayName"
              defaultValue={member.displayName}
              required
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white"
            />
          </label>
          <label className="grid gap-2 text-sm text-stone-300">
            Email
            <input
              type="email"
              disabled
              value={member.email}
              className="rounded-2xl border border-white/8 bg-black/10 px-4 py-3 text-stone-500"
            />
          </label>
          <label className="grid gap-2 text-sm text-stone-300">
            Mobile phone
            <input
              type="tel"
              name="phone"
              defaultValue={member.phone ?? ""}
              placeholder="+13035550123"
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white"
            />
          </label>
          <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-4 text-sm text-stone-200">
            <input
              type="checkbox"
              name="smsOptIn"
              defaultChecked={member.smsOptIn}
              className="size-4"
            />
            Receive SMS alerts when a tee time opens or a waitlist seat clears
          </label>
        </div>
        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            className="rounded-full bg-[#cdb57a] px-5 py-3 text-sm font-semibold text-[#09110d] transition hover:bg-[#dcc995]"
          >
            Save profile
          </button>
        </div>
      </form>
    </div>
  );
}

