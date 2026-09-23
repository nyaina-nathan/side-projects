import { JetBrains_Mono, Limelight } from "next/font/google";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

const limelight = Limelight({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-limelight",
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`h-full scroll-smooth antialiased ${jetbrainsMono.variable} ${limelight.variable} font-mono`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
