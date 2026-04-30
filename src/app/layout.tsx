import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AppProviders from "@/components/providers/AppProviders";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Phone Shop MS",
  description: "High-end Phone Shop Management System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('theme');var dark=(t!=='light');var e=document.documentElement;if(dark){e.classList.add('dark');}else{e.classList.remove('dark');}}catch(e){document.documentElement.classList.add('dark');}})();",
          }}
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
        />
      </head>
      <body className={`${inter.variable} font-body text-on-surface bg-surface min-h-screen`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
