type FlashBannerProps = {
  message: string | null | undefined;
  tone?: "success" | "error";
};

export function FlashBanner({ message, tone = "success" }: FlashBannerProps) {
  if (!message) {
    return null;
  }

  const classes =
    tone === "error"
      ? "border-rose-500/30 bg-rose-500/10 text-rose-100"
      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-100";

  return (
    <div className={`rounded-3xl border px-4 py-3 text-sm ${classes}`}>{message}</div>
  );
}

