import { AppShell } from "@/components/app-shell";
import { requireViewer } from "@/lib/auth";
import { signOutAction } from "@/app/actions";

export default async function ProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const member = await requireViewer();

  return (
    <AppShell member={member} signOutAction={signOutAction}>
      {children}
    </AppShell>
  );
}

