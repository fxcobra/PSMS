"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getOrder } from "@/app/actions/order";
import { Download, ArrowLeft } from "lucide-react";
import { useConfig } from "@/context/ConfigContext";

export default function POSReceiptPage() {
  const { systemName } = useConfig();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params?.id || "";

  const [order, setOrder] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await getOrder(orderId);
      if (!mounted) return;
      if (!r.success) {
        setErrorText(typeof r.error === "string" ? r.error : "Failed to load receipt");
        setOrder(null);
        setIsLoading(false);
        return;
      }
      setOrder(r.data as any);
      setIsLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [orderId]);

  const posMeta = useMemo(() => {
    const e = (order?.events || []).find((x: any) => x.key === "pos_meta");
    if (!e?.desc) return { paymentMethod: "—", cashierName: "—", customerName: null as string | null, customerPhone: null as string | null };
    try {
      const j = JSON.parse(e.desc);
      return {
        paymentMethod: j?.paymentMethod || "—",
        cashierName: j?.cashierName || "—",
        customerName: typeof j?.customerName === "string" ? j.customerName : null,
        customerPhone: typeof j?.customerPhone === "string" ? j.customerPhone : null,
      };
    } catch {
      return { paymentMethod: "—", cashierName: "—", customerName: null, customerPhone: null };
    }
  }, [order?.events]);

  const items = useMemo(() => {
    const list = (order?.items || []).map((it: any) => ({
      id: it.productId,
      name: it.product?.name || "Item",
      grade: it.product?.grade || null,
      imei: it.product?.identifier || null,
      qty: Number(it.quantity || 1),
      unit: Number(it.unitPrice || 0),
      total: Number(it.unitPrice || 0) * Number(it.quantity || 1),
    }));
    return list.length ? list : [];
  }, [order?.items]);

  const totals = useMemo(() => {
    const sub = items.reduce((s: number, it: any) => s + it.total, 0);
    const delivery = Number(order?.deliveryFee || 0);
    const grand = Number(order?.totalAmount || 0);
    return { sub, delivery, grand };
  }, [items, order?.deliveryFee, order?.totalAmount]);

  const dateText = useMemo(() => {
    if (!order?.createdAt) return "—";
    const d = new Date(order.createdAt);
    if (Number.isNaN(d.getTime())) return "—";
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
  }, [order?.createdAt]);

  return (
    <div className="min-h-screen bg-surface print:bg-white">
      <div className="print:hidden px-4 pt-24 pb-4 max-w-2xl mx-auto flex items-center justify-between gap-3">
        <button
          onClick={() => router.back()}
          className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-[10px] hover:bg-white/10 transition-all flex items-center gap-2"
          type="button"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <button
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl bg-primary text-on-primary font-black uppercase tracking-widest text-[10px] hover:brightness-110 transition-all flex items-center gap-2"
          type="button"
        >
          <Download className="h-4 w-4" />
          Print
        </button>
      </div>

      <main className="px-3 pb-10 print:p-0">
        <div className="mx-auto w-[360px] max-w-full bg-white text-black rounded-2xl border border-black/10 shadow-premium print:shadow-none print:border-0 print:rounded-none print:w-[80mm]">
          {isLoading ? (
            <div className="p-6 text-sm font-bold">Loading…</div>
          ) : errorText ? (
            <div className="p-6 text-sm font-bold text-red-600">{errorText}</div>
          ) : (
            <div className="p-5">
              <div className="text-center">
                <p className="text-lg font-black">{systemName}</p>
                <p className="text-[10px] text-black/60 font-bold uppercase tracking-widest mt-1">POS Receipt</p>
                <p className="text-[10px] text-black/60 mt-2">{dateText}</p>
              </div>

              <div className="mt-4 border-t border-dashed border-black/30 pt-4 space-y-2 text-[11px]">
                <div className="flex justify-between gap-3">
                  <span className="text-black/70 font-bold">Receipt</span>
                  <span className="font-mono">{orderId.slice(0, 10).toUpperCase()}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-black/70 font-bold">Payment</span>
                  <span className="font-black">{posMeta.paymentMethod}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-black/70 font-bold">Sales</span>
                  <span className="font-black">{posMeta.cashierName}</span>
                </div>
              </div>

              <div className="mt-4 border-t border-dashed border-black/30 pt-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-black/60">Customer</p>
                <p className="text-[11px] font-bold mt-2">{posMeta.customerName || order?.customer?.name || "Walk-in"}</p>
                <p className="text-[11px] text-black/70">{posMeta.customerPhone || order?.customer?.phone || "—"}</p>
              </div>

              <div className="mt-4 border-t border-dashed border-black/30 pt-4">
                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-black/60">
                  <span>Item</span>
                  <span>Total</span>
                </div>
                <div className="mt-3 space-y-3">
                  {items.map((it: any) => (
                    <div key={it.id} className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-black truncate">{it.name}</p>
                        <p className="text-[10px] text-black/60 font-mono">
                          {it.qty} x ₵ {it.unit.toLocaleString()}
                        </p>
                        {it.grade ? (
                          <p className="text-[10px] text-black/60 font-bold uppercase tracking-widest mt-1 truncate">
                            Condition: <span className="text-black font-black">{String(it.grade)}</span>
                          </p>
                        ) : null}
                        {it.imei ? <p className="text-[10px] text-black/60 font-mono break-all">IMEI: {String(it.imei)}</p> : null}
                      </div>
                      <p className="text-[11px] font-black font-mono">₵ {it.total.toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 border-t border-dashed border-black/30 pt-4 space-y-2 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-black/70 font-bold">Subtotal</span>
                  <span className="font-mono">₵ {totals.sub.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-black/70 font-bold">Delivery</span>
                  <span className="font-mono">₵ {totals.delivery.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-end pt-2 border-t border-black/10">
                  <span className="text-black font-black">TOTAL</span>
                  <span className="text-lg font-black font-mono">₵ {totals.grand.toLocaleString()}</span>
                </div>
              </div>

              <div className="mt-5 text-center border-t border-dashed border-black/30 pt-4">
                <p className="text-[10px] text-black/60 font-bold uppercase tracking-widest">Thank you</p>
                <p className="text-[10px] text-black/50 mt-2">Keep this receipt for returns.</p>
              </div>
            </div>
          )}
        </div>
      </main>

      <style jsx global>{`
        @media print {
          @page {
            size: 80mm auto;
            margin: 4mm;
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

