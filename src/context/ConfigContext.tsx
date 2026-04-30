"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

interface ConfigContextType {
  systemName: string;
  setSystemName: (name: string) => void;
  isSidebarMinimized: boolean;
  setIsSidebarMinimized: (min: boolean) => void;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  storefrontFooterText: string;
  setStorefrontFooterText: (text: string) => void;
  storefrontSocials: { website?: string; instagram?: string; x?: string; facebook?: string; whatsapp?: string };
  setStorefrontSocials: (socials: { website?: string; instagram?: string; x?: string; facebook?: string; whatsapp?: string }) => void;
}

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);

export function ConfigProvider({ children }: { children: React.ReactNode }) {
  const [systemName, setSystemName] = useState("ShopManager Pro");
  const [isSidebarMinimized, setIsSidebarMinimized] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [storefrontFooterText, setStorefrontFooterText] = useState("© 2024 ShopManager Pro Ghana. High-end retail redefined. Designed for the digital native.");
  const [storefrontSocials, setStorefrontSocials] = useState<{ website?: string; instagram?: string; x?: string; facebook?: string; whatsapp?: string }>({});

  // Load from local storage on mount
  useEffect(() => {
    const savedName = localStorage.getItem("systemName");
    if (savedName) {
      setSystemName(savedName);
    }
    const savedMinimized = localStorage.getItem("sidebarMinimized");
    if (savedMinimized) {
      setIsSidebarMinimized(savedMinimized === "true");
    }
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    } else {
      document.documentElement.classList.add("dark");
    }
    const savedFooter = localStorage.getItem("storefrontFooterText");
    if (savedFooter) setStorefrontFooterText(savedFooter);
    const savedSocials = localStorage.getItem("storefrontSocials");
    if (savedSocials) {
      try {
        const parsed = JSON.parse(savedSocials);
        if (parsed && typeof parsed === "object") setStorefrontSocials(parsed);
      } catch {
      }
    }
  }, []);

  // Save to local storage on change
  const updateSystemName = (name: string) => {
    setSystemName(name);
    localStorage.setItem("systemName", name);
  };

  const updateIsSidebarMinimized = (min: boolean) => {
    setIsSidebarMinimized(min);
    localStorage.setItem("sidebarMinimized", min.toString());
  };

  const updateTheme = (t: "dark" | "light") => {
    setTheme(t);
    localStorage.setItem("theme", t);
    document.documentElement.classList.toggle("dark", t === "dark");
  };

  const updateStorefrontFooterText = (text: string) => {
    setStorefrontFooterText(text);
    localStorage.setItem("storefrontFooterText", text);
  };

  const updateStorefrontSocials = (socials: { website?: string; instagram?: string; x?: string; facebook?: string; whatsapp?: string }) => {
    setStorefrontSocials(socials);
    localStorage.setItem("storefrontSocials", JSON.stringify(socials || {}));
  };

  return (
    <ConfigContext.Provider value={{ 
      systemName, 
      setSystemName: updateSystemName,
      isSidebarMinimized,
      setIsSidebarMinimized: updateIsSidebarMinimized,
      theme,
      setTheme: updateTheme,
      storefrontFooterText,
      setStorefrontFooterText: updateStorefrontFooterText,
      storefrontSocials,
      setStorefrontSocials: updateStorefrontSocials
    }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig() {
  const context = useContext(ConfigContext);
  if (context === undefined) {
    throw new Error("useConfig must be used within a ConfigProvider");
  }
  return context;
}
