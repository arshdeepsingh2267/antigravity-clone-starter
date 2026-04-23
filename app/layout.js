import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"] });

export const metadata = {
  title: "Antigravity Clone",
  description: "An AI agent loop built with LangGraph and Next.js",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${inter.className} antialiased bg-[#0f111a] text-slate-200 h-screen w-screen overflow-hidden`}>
        {children}
      </body>
    </html>
  );
}
