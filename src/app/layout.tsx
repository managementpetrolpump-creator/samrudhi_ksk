import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Samrudhi KSK | Petrol Pump Management",
  description: "Fuel sales, daily accounting and petrol pump management system.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
