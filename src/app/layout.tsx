import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fairway Friends",
  description: "A private golf group app for tee times, bookings, and waitlists.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
