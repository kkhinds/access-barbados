import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";

// Downloaded at build and served from our own domain.
const barlow = Barlow({ weight: ["400", "500", "600"], subsets: ["latin"], display: "swap", variable: "--font-barlow" });
const barlowCondensed = Barlow_Condensed({
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-barlow-condensed",
});

export const metadata: Metadata = {
  title: "Access Barbados | Wheelchair Transfer Rides in Barbados",
  description:
    "Door-to-door rides across Barbados for elderly people and people with mobility challenges who can move from a wheelchair to a car seat with a caregiver's help. We go to the doctor, the QEH, physio, the shops, church and the airport.",
  openGraph: {
    title: "Access Barbados | Wheelchair Transfer Rides",
    description:
      "Door-to-door rides across Barbados for people who can move from a wheelchair to a car seat with a caregiver's help. Call us. We'll be there.",
    type: "website",
    locale: "en_BB",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1d3a",
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
