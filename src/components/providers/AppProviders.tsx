"use client";

import { SessionProvider } from "next-auth/react";
import { ConfigProvider } from "@/context/ConfigContext";

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ConfigProvider>{children}</ConfigProvider>
    </SessionProvider>
  );
}

