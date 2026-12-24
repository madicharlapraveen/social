"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Search, ShoppingBag, Trash2, X } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";

export type OrderStatus = "new" | "confirmed" | "paid" | "delivered" | "cancelled";

export interface OrderItem {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  channel: "WhatsApp" | "Instagram" | "Facebook" | "Manual";
  itemsSummary: string;
  amountInr: number;
  status: OrderStatus;
  paymentGateway: "razorpay" | "cashfree" | "phonepe" | "cod" | "pending";
  createdAt: string;
}

const STATUS_STYLE: Record<OrderStatus, { label: string; cls: string }> = {
  new: { label: "New", cls: "bg-blue-50 text-blue-700 border-blue-200/80" },
  confirmed: { label: "Confirmed", cls: "bg-amber-50 text-amber-700 border-amber-200/80" },
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
  delivered: { label: "Delivered", cls: "bg-indigo-50 text-indigo-700 border-indigo-200/80" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

export function OrdersView() {
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [liveSynced, setLiveSynced] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [notice, setNotice] = useState<string | null>(null);

  // Create order modal
  const [modalOpen, setModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [channel, setChannel] = useState<OrderItem["channel"]>("WhatsApp");
  const [itemsSummary, setItemsSummary] = useState("");
  const [amountInr, setAmountInr] = useState("");
  const [paymentGateway, setPaymentGateway] = useState<OrderItem["paymentGateway"]>("phonepe");

  const getToken = useCallback(async () => {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) return null;
    return user.getIdToken();
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      if (!token) {
        setLiveSynced(false);
        setLoading(false);
        return;
      }
      const res = await fetch("/api/orders", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setLiveSynced(false);
        setLoading(false);
        return;
      }
      const data = (await res.json()) as { orders?: OrderItem[] };
      setOrders(data.orders ?? []);
      setLiveSynced(true);
    } catch {
      setLiveSynced(false);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.itemsSummary.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.status === "paid" || o.status === "delivered");
    const revenue = paid.reduce((sum, o) => sum + (o.amountInr || 0), 0);
    return { total: orders.length, paidCount: paid.length, revenue };
  }, [orders]);

  async function handleCreateOrder(e: FormEvent) {
    e.preventDefault();
    const payload = {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      channel,
      itemsSummary: itemsSummary.trim(),
      amountInr: Number(amountInr) || 0,
      paymentGateway,
    };
    if (!payload.customerName || !payload.itemsSummary) return;

    const token = await getToken();
    if (token) {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { order: OrderItem };
        setOrders((prev) => [data.order, ...prev]);
        setLiveSynced(true);
        setNotice(`Saved ${data.order.orderNumber} to Firestore.`);
      } else {
        setNotice("Could not save order to server. Check Firebase Admin configuration.");
      }
    } else {
      const localOrder: OrderItem = {
        id: `local-${Date.now()}`,
        orderNumber: `ORD-${Date.now().toString().slice(-6)}`,
        ...payload,
        status: "new",
        createdAt: new Date().toISOString(),
      };
      setOrders((prev) => [localOrder, ...prev]);
      setNotice("Added order locally (sign in to persist orders to Firestore).");
    }

    setCustomerName("");
    setCustomerPhone("");
    setItemsSummary("");
    setAmountInr("");
    setModalOpen(false);
  }

  async function handleStatusChange(id: string, nextStatus: OrderStatus) {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: nextStatus } : o)));
    const token = await getToken();
    if (token && !id.startsWith("local-")) {
      await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
    }
  }

  async function handleDelete(id: string) {
    setOrders((prev) => prev.filter((o) => o.id !== id));
    const token = await getToken();
    if (token && !id.startsWith("local-")) {
      await fetch(`/api/orders/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Orders
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Track orders created from WhatsApp, Instagram, Facebook or manual entries.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
              liveSynced ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            {liveSynced ? "Firestore live" : "Sign in to sync"}
          </span>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            <span>New order</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-black/[0.06] overflow-hidden rounded-xl border border-black/[0.08] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <div className="text-[12px] text-[var(--text-muted)]">Total orders</div>
          <div className="mt-1 text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-[12px] text-[var(--text-muted)]">Paid & delivered</div>
          <div className="mt-1 text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {stats.paidCount}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-[12px] text-[var(--text-muted)]">Collected revenue</div>
          <div className="mt-1 text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            ₹{stats.revenue.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            strokeWidth={1.75}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, customer or item"
            className="h-9 w-64 rounded-lg border border-black/[0.1] bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#2563eb]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "new", "confirmed", "paid", "delivered", "cancelled"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full border px-3 py-1 text-[11.5px] font-medium capitalize transition-colors ${
                statusFilter === st
                  ? "border-[#2563eb] bg-blue-50 text-[#2563eb]"
                  : "border-black/[0.08] bg-white text-[var(--text-secondary)] hover:bg-slate-50"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/80 px-3.5 py-2 text-[12.5px] font-medium text-blue-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Empty or Table */}
      {loading ? (
        <div className="rounded-xl border border-black/[0.08] bg-white p-10 text-center text-[13px] text-[var(--text-muted)]">
          Loading orders…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-black/[0.08] bg-white px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-[#2563eb]">
            <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h3 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)]">
            No orders yet
          </h3>
          <p className="mt-1 max-w-[300px] text-[12.5px] text-[var(--text-muted)]">
            Create an order manually or connect WhatsApp & Instagram to capture orders automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="border-b border-black/[0.06] bg-slate-50/80 text-[12px] font-medium text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Gateway</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {filtered.map((o) => {
                const style = STATUS_STYLE[o.status];
                return (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-[12px] font-medium text-[var(--text-primary)]">
                      {o.orderNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--text-primary)]">{o.customerName}</div>
                      {o.customerPhone && (
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          {o.customerPhone}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{o.channel}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{o.itemsSummary}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium text-[var(--text-primary)] tabular-nums">
                      ₹{o.amountInr.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 capitalize text-[var(--text-secondary)]">
                      {o.paymentGateway}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Status for ${o.orderNumber}`}
                        value={o.status}
                        onChange={(e) => void handleStatusChange(o.id, e.target.value as OrderStatus)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium outline-none ${style.cls}`}
                      >
                        <option value="new">New</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="paid">Paid</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Delete ${o.orderNumber}`}
                        onClick={() => void handleDelete(o.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* New Order Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-order-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleCreateOrder}
            className="w-full max-w-md space-y-4 rounded-xl border border-black/[0.08] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 id="new-order-title" className="text-[16px] font-semibold text-[var(--text-primary)]">
                New order
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="ord-name" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                  Customer name
                </label>
                <input
                  id="ord-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Priya Sharma"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-phone" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    Phone / Handle
                  </label>
                  <input
                    id="ord-phone"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98480..."
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label htmlFor="ord-channel" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    Channel
                  </label>
                  <select
                    id="ord-channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as OrderItem["channel"])}
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[13px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Instagram">Instagram</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ord-items" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                  Items
                </label>
                <input
                  id="ord-items"
                  required
                  value={itemsSummary}
                  onChange={(e) => setItemsSummary(e.target.value)}
                  placeholder="2× Vitamin C Serum"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-amount" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    Amount (₹)
                  </label>
                  <input
                    id="ord-amount"
                    type="number"
                    min="0"
                    required
                    value={amountInr}
                    onChange={(e) => setAmountInr(e.target.value)}
                    placeholder="1798"
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label htmlFor="ord-gateway" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    Payment gateway
                  </label>
                  <select
                    id="ord-gateway"
                    value={paymentGateway}
                    onChange={(e) =>
                      setPaymentGateway(e.target.value as OrderItem["paymentGateway"])
                    }
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[13px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="phonepe">PhonePe</option>
                    <option value="cashfree">Cashfree</option>
                    <option value="razorpay">Razorpay</option>
                    <option value="cod">Cash on delivery</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-black/[0.06] pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-black/[0.1] px-3.5 py-1.5 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563eb] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                Create order
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
