import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prescription X: the prescription, with the gaps showing",
  description: "A scribe for busy OPDs. It writes what was said, leaves a blank where nothing was, and lets the doctor finish in one line.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d7e8f6" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
