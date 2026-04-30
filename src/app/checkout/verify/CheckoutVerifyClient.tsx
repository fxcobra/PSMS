"use client";

import { useEffect } from "react";

export default function CheckoutVerifyClient({ success }: { success: boolean }) {
  useEffect(() => {
    if (!success) return;
    try {
      localStorage.removeItem("cart");
    } catch {
    }
  }, [success]);

  return null;
}

