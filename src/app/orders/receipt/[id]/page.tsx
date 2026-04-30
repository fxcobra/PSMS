"use client";

import TopAppBar from "@/components/layout/TopAppBar";
import { useConfig } from "@/context/ConfigContext";
import { 
  Download
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { getOrder } from "@/app/actions/order";

type ReceiptOrder = {
  id: string;
  totalAmount: number;
  deliveryFee?: number;
  deliveryName?: string | null;
  deliveryTimeframe?: string | null;
  deliveryType?: string | null;
  deliveryAddress?: string | null;
  createdAt?: string | Date;
  customer?: { name?: string | null; email?: string | null; phone?: string | null } | null;
  items?: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
    product?: { name?: string | null; specs?: string | null; identifier?: string | null; grade?: string | null } | null;
  }>;
  products: Array<{ id: string; name: string; specs: string; identifier: string | null; grade?: string | null; image: string | null }>;
};

export default function DigitalReceipt() {
  const { systemName } = useConfig();
  const params = useParams<{ id: string }>();
  const orderId = params?.id || "";
  const [order, setOrder] = useState<ReceiptOrder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [receiptUrl, setReceiptUrl] = useState("");

  useEffect(() => {
    if (!orderId) return;
    let mounted = true;
    setIsLoading(true);
    (async () => {
      const orderRes = await getOrder(orderId);
      if (!mounted) return;
      setOrder(orderRes.success ? (orderRes.data as any) : null);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [orderId]);

  useEffect(() => {
    try {
      setReceiptUrl(window.location.href);
    } catch {
      setReceiptUrl("");
    }
  }, [orderId]);

  const product = order?.products?.[0];
  const deliveryFee = Number(order?.deliveryFee || 0);
  const base = Math.max(0, Number(order?.totalAmount || 0) - deliveryFee);
  const deliveryLabel = order?.deliveryName || (order?.deliveryType === "PICKUP" ? "Store Pickup" : "Delivery");
  const deliveryTimeframe = order?.deliveryTimeframe || null;
  const isPickup = order?.deliveryType === "PICKUP";
  const items = useMemo(() => {
    return (order?.items || []).map((it) => ({
      id: it.productId,
      name: it.product?.name || "Item",
      desc: it.product?.specs || "",
      grade: it.product?.grade || null,
      imei: it.product?.identifier || null,
      qty: Math.max(1, Number(it.quantity || 1)),
      unit: Number(it.unitPrice || 0),
      total: Number(it.unitPrice || 0) * Math.max(1, Number(it.quantity || 1)),
    }));
  }, [order?.items]);
  const subTotal = useMemo(() => items.reduce((s, it) => s + it.total, 0), [items]);
  const grandTotal = Number(order?.totalAmount || 0);
  const dateText = useMemo(() => {
    if (!order?.createdAt) return "—";
    const d = new Date(order.createdAt);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toISOString().slice(0, 10);
  }, [order?.createdAt]);

  return (
    <div className="min-h-screen bg-surface selection:bg-primary selection:text-on-primary print:bg-white print:text-black">
      <div className="print:hidden">
        <TopAppBar />
      </div>
      
      <main className="pt-32 pb-24 px-4 md:px-0 flex flex-col items-center relative print:pt-0 print:pb-0 print:px-0">
        {/* Background Mesh */}
        <div className="fixed inset-0 pointer-events-none z-0 print:hidden">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(at_0%_0%,_rgba(143,245,255,0.1)_0px,_transparent_50%),radial-gradient(at_100%_100%,_rgba(214,116,255,0.1)_0px,_transparent_50%)] opacity-50" />
        </div>

        <div className="relative z-10 w-full flex flex-col items-center">
          <div className="w-full max-w-4xl mb-4 print:hidden flex justify-end gap-3">
            <button
              onClick={() => window.print()}
              disabled={!order || isLoading}
              className="px-5 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 active:scale-95 transition-all disabled:opacity-60"
              type="button"
            >
              <span className="inline-flex items-center gap-2">
                <Download className="h-4 w-4" />
                Save PDF
              </span>
            </button>
          </div>

          <div className="w-full max-w-4xl print:max-w-none print:w-[210mm] bg-white text-black rounded-2xl border border-black/10 shadow-premium print:shadow-none print:rounded-none print:border-0 overflow-hidden print:m-0">
            <div className="flex items-stretch justify-between gap-6 border-b border-black/10 p-8 print:p-10 print:pb-6">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center font-black text-primary">
                  {systemName.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <p className="text-xl font-black tracking-tight">{systemName}</p>
                  <p className="text-xs text-black/60 font-bold uppercase tracking-widest mt-1">Invoice / Receipt</p>
                  <p className="text-xs text-black/60 mt-3">Kumasi Hub • Ghana</p>
                </div>
              </div>
              <div className="text-right">
                <div className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary/10 border border-primary/25">
                  <span className="text-xs font-black text-primary tracking-widest">PAID</span>
                </div>
                <div className="mt-4 grid gap-1 text-xs">
                  <div className="flex justify-end gap-3">
                    <span className="text-black/60 font-bold uppercase tracking-widest">Invoice</span>
                    <span className="font-mono font-bold">#{orderId.slice(0, 10).toUpperCase()}</span>
                  </div>
                  <div className="flex justify-end gap-3">
                    <span className="text-black/60 font-bold uppercase tracking-widest">Date</span>
                    <span className="font-mono">{dateText}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 px-8 pt-6 print:px-10">
              <div className="rounded-xl border border-black/10 p-5">
                <p className="text-[10px] font-black uppercase tracking-widest text-black/60">Invoice To</p>
                <p className="mt-2 font-black">{order?.customer?.name || "Customer"}</p>
                <p className="text-sm text-black/70">{order?.customer?.email || "—"}</p>
                <p className="text-sm text-black/70">{order?.customer?.phone || "—"}</p>
              </div>
              <div className="rounded-xl border border-black/10 p-5">
                <p className="text-[10px] font-black uppercase tracking-widest text-black/60">Delivery</p>
                <p className="mt-2 font-black">{deliveryLabel}</p>
                <p className="text-sm text-black/70">{deliveryTimeframe ? `Timeframe: ${deliveryTimeframe}` : "Timeframe: —"}</p>
                <p className="text-sm text-black/70">{isPickup ? "Pickup: Kumasi Hub" : order?.deliveryAddress || "—"}</p>
              </div>
            </div>

            <div className="px-8 pt-6 print:px-10">
              <div className="overflow-hidden rounded-xl border border-black/10">
                <table className="w-full text-sm">
                  <thead className="bg-primary/10 border-b border-black/10">
                    <tr className="text-left text-[10px] font-black uppercase tracking-widest text-black/60">
                      <th className="px-4 py-3 w-12">#</th>
                      <th className="px-4 py-3">Item Description</th>
                      <th className="px-4 py-3 text-right w-28">Price</th>
                      <th className="px-4 py-3 text-right w-20">Qty</th>
                      <th className="px-4 py-3 text-right w-32">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/10">
                    {(items.length ? items : [{ id: product?.id || "1", name: product?.name || "—", desc: product?.specs || "", grade: (product as any)?.grade || null, imei: (product as any)?.identifier || null, qty: 1, unit: base, total: base }]).map((it, idx) => (
                      <tr key={it.id} className="align-top">
                        <td className="px-4 py-4 font-black text-black/60">{idx + 1}</td>
                        <td className="px-4 py-4">
                          <p className="font-black text-black">{it.name}</p>
                          {it.desc ? <p className="text-xs text-black/60 mt-1">{it.desc}</p> : null}
                          {it.grade ? (
                            <p className="text-[10px] text-black/60 mt-2 font-bold uppercase tracking-widest">
                              Condition: <span className="text-black font-black">{String(it.grade)}</span>
                            </p>
                          ) : null}
                          {it.imei ? <p className="text-[10px] text-black/60 mt-1 font-mono break-all">IMEI: {String(it.imei)}</p> : null}
                        </td>
                        <td className="px-4 py-4 text-right font-mono">₵ {it.unit.toLocaleString()}</td>
                        <td className="px-4 py-4 text-right font-black">{it.qty}</td>
                        <td className="px-4 py-4 text-right font-mono font-bold">₵ {it.total.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-8 pt-6 pb-8 print:px-10 print:pb-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-xl border border-black/10 p-5">
                <p className="text-[10px] font-black uppercase tracking-widest text-black/60">Payment Info</p>
                <p className="mt-2 text-sm text-black/80">
                  Method: <span className="font-black">Paystack</span>
                </p>
                <p className="text-sm text-black/80">
                  Status: <span className="font-black">Verified</span>
                </p>
                <p className="text-sm text-black/60 mt-3 break-all">{receiptUrl || "—"}</p>
              </div>
              <div className="rounded-xl border border-black/10 p-5">
                <div className="flex justify-between text-sm">
                  <span className="text-black/60 font-bold uppercase tracking-widest text-[10px]">Subtotal</span>
                  <span className="font-mono">₵ {subTotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mt-3">
                  <span className="text-black/60 font-bold uppercase tracking-widest text-[10px]">{deliveryLabel}</span>
                  <span className="font-mono">₵ {deliveryFee.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-end mt-6 pt-4 border-t border-black/10">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-black/60">Grand Total</p>
                    <p className="text-2xl font-black text-black tracking-tight mt-1">₵ {grandTotal.toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase tracking-widest text-black/60">Authorized By</p>
                    <p className="mt-2 font-black">{systemName}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-8 pb-8 print:px-10 print:pb-10 border-t border-black/10 text-[10px] text-black/60">
              <p className="font-bold uppercase tracking-widest">Terms</p>
              <p className="mt-2 leading-relaxed">
                This receipt confirms payment for the items listed above. For support, contact {systemName}.
              </p>
            </div>
          </div>
        </div>
      </main>

      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 12mm;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            background: #fff !important;
          }
        }
      `}</style>
    </div>
  );
}
