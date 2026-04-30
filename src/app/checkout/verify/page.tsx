import TopAppBar from "@/components/layout/TopAppBar";
import { verifyAndFinalizePaystackPayment } from "@/app/actions/payment";
import Link from "next/link";
import CheckoutVerifyClient from "./CheckoutVerifyClient";

export default async function CheckoutVerifyPage({
  searchParams,
}: {
  searchParams: { reference?: string; trxref?: string };
}) {
  const ref = searchParams.reference || searchParams.trxref;

  const result = ref
    ? await verifyAndFinalizePaystackPayment({ reference: ref })
    : { success: false as const, error: "Missing Paystack reference" };

  return (
    <div className="min-h-screen bg-surface selection:bg-primary/30">
      <TopAppBar />
      <CheckoutVerifyClient success={result.success} />
      <main className="pt-28 px-6 pb-16">
        <div className="max-w-[820px] mx-auto">
          <div className="glass-card rounded-[2.5rem] p-8 md:p-10 border border-white/5 shadow-premium inner-glow">
            {result.success ? (
              <div className="space-y-6">
                <h1 className="text-4xl font-black text-white tracking-tight">
                  Payment Confirmed
                </h1>
                <p className="text-on-surface-variant">
                  Order ID: <span className="text-white font-bold">{result.data.orderId}</span>
                </p>
                <div className="flex gap-4 flex-wrap pt-4">
                  <Link
                    href={`/orders/receipt/${result.data.orderId}`}
                    className="px-8 py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs"
                  >
                    View Receipt
                  </Link>
                  <Link
                    href="/storefront"
                    className="px-8 py-4 rounded-2xl bg-surface-container-high border border-white/10 text-white font-black uppercase tracking-widest text-xs"
                  >
                    Back to Storefront
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <h1 className="text-4xl font-black text-white tracking-tight">
                  Payment Not Completed
                </h1>
                <p className="text-error font-bold">{result.error}</p>
                <div className="flex gap-4 flex-wrap pt-4">
                  <Link
                    href="/storefront"
                    className="px-8 py-4 rounded-2xl bg-primary text-on-primary font-black uppercase tracking-widest text-xs"
                  >
                    Return to Storefront
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
