import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartSift | Complaint Intelligence",
  description: "A triage workspace for customer feedback and product issues.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
