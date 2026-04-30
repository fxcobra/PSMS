import "server-only";

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;
const PAYSTACK_PUBLIC_KEY = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

if (!PAYSTACK_SECRET_KEY) {
  throw new Error("PAYSTACK_SECRET_KEY is not set");
}

export const paystack = {
  initializeTransaction: async (email: string, amount: number, metadata?: any) => {
    if (PAYSTACK_PUBLIC_KEY) {
      const secretIsLive = PAYSTACK_SECRET_KEY.startsWith("sk_live_");
      const publicIsLive = PAYSTACK_PUBLIC_KEY.startsWith("pk_live_");
      if (secretIsLive !== publicIsLive) {
        throw new Error("Paystack keys mismatch (use both test keys or both live keys)");
      }
    }

    const callbackUrl = process.env.NEXTAUTH_URL
      ? `${process.env.NEXTAUTH_URL}/checkout/verify`
      : undefined;

    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: Math.round(amount * 100), // Convert to kobo/pesewas
        currency: "GHS",
        metadata,
        ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.status) {
      throw new Error(data?.message || `Paystack initialize failed (${response.status})`);
    }
    return data.data;
  },

  verifyTransaction: async (reference: string) => {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      },
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.status) {
      throw new Error(data?.message || `Paystack verify failed (${response.status})`);
    }
    return data.data;
  },
};
