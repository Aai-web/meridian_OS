import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { MeridianProvider } from "@/context/MeridianContext";
import { CommandPalette } from "@/components/CommandPalette";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Meridian OS — Institutional Academic & Career Intelligence",
    template: "%s · Meridian OS",
  },
  applicationName: "Meridian OS",
  description:
    "Institutional academic forecasting (XGBoost, LightGBM, CatBoost, MLP Stacking), 95% conformal intervals, hybrid ATS auditing, and Student Digital Twin telemetry.",
  keywords: [
    "Academic Forecasting",
    "Student Digital Twin",
    "Stacking Regressor",
    "Conformal Prediction",
    "ATS Analyzer",
    "Career Intelligence",
  ],
  openGraph: {
    title: "Meridian OS — Institutional Academic & Career Intelligence",
    description:
      "Multi-algorithm ML academic predictor, conformal prediction telemetry, hybrid ATS auditing, and personalized career roadmaps.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <MeridianProvider>
          {children}
          <CommandPalette />
        </MeridianProvider>
      </body>
    </html>
  );
}
