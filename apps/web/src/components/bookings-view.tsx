"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarCheck, Plus, Search, Trash2, X } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";

type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

interface BookingItem {
  id: string;
  customerName: string;
  customerPhone: string;
  service: string;
  date: string;
  timeSlot: string;
  channel: "WhatsApp" | "Instagram" | "Facebook" | "Manual";
  status: BookingStatus;
  notes: string;
}

const STATUS_STYLE: Record<BookingStatus, { cls: string }> = {
  pending: { cls: "bg-amber-50 text-amber-700 border-amber-200/80" },
  confirmed: { cls: "bg-blue-50 text-blue-700 border-blue-200/80" },
  completed: { cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
  cancelled: { cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

export function BookingsView() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus>("all");
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [service, setService] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState("10:30 AM");
  const [channel, setChannel] = useState<BookingItem["channel"]>("WhatsApp");
  const [notes, setNotes] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) {
        setLoading(false);
        return;
      }
      const token = await user.getIdToken();
      const res = await fetch("/api/bookings", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { bookings?: BookingItem[] };
      if (data.bookings) setBookings(data.bookings);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.customerName.toLowerCase().includes(q) ||
        b.service.toLowerCase().includes(q) ||
        b.date.includes(q)
      );
    });
  }, [bookings, search, statusFilter]);

  const counts = useMemo(
    () => ({
      total: bookings.length,
      confirmed: bookings.filter((b) => b.status === "confirmed").length,
      completed: bookings.filter((b) => b.status === "completed").length,
      cancelled: bookings.filter((b) => b.status === "cancelled").length,
    }),
    [bookings]
  );

  async function handleCreateBooking(e: FormEvent) {
    e.preventDefault();
    const payload = {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      service: service.trim(),
      date,
      timeSlot: timeSlot.trim(),
      channel,
      notes: notes.trim(),
    };
    if (!payload.customerName || !payload.service) return;

    const user = getFirebaseAuth()?.currentUser;
    if (user) {
      const token = await user.getIdToken();
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { booking: BookingItem };
        setBookings((prev) => [data.booking, ...prev]);
        setNotice(`Booked ${data.booking.customerName} on ${data.booking.date} at ${data.booking.timeSlot}.`);
      }
    } else {
      setBookings((prev) => [
        { id: `local-${Date.now()}`, ...payload, status: "confirmed" },
        ...prev,
      ]);
      setNotice("Added booking locally (sign in to save to Firestore).");
    }

    setCustomerName("");
    setCustomerPhone("");
    setService("");
    setNotes("");
    setModalOpen(false);
  }

  async function handleStatusChange(id: string, nextStatus: BookingStatus) {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status: nextStatus } : b)));
    const user = getFirebaseAuth()?.currentUser;
    if (user && !id.startsWith("local-")) {
      const token = await user.getIdToken();
      await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, status: nextStatus }),
      });
    }
  }

  async function handleDelete(id: string) {
    setBookings((prev) => prev.filter((b) => b.id !== id));
    const user = getFirebaseAuth()?.currentUser;
    if (user && !id.startsWith("local-")) {
      const token = await user.getIdToken();
      await fetch(`/api/bookings?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
            Bookings
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Manage appointments booked via WhatsApp, Instagram, Facebook or manually.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          <span>New booking</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 divide-y divide-black/[0.06] overflow-hidden rounded-xl border border-black/[0.08] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: "Total bookings", value: counts.total },
          { label: "Confirmed", value: counts.confirmed },
          { label: "Completed", value: counts.completed },
          { label: "Cancelled", value: counts.cancelled },
        ].map((s) => (
          <div key={s.label} className="px-4 py-4">
            <div className="text-[12px] text-[var(--text-muted)]">{s.label}</div>
            <div className="mt-1 text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
              {s.value}
            </div>
          </div>
        ))}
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
            placeholder="Search customer, service or date"
            className="h-9 w-64 rounded-lg border border-black/[0.1] bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#2563eb]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "confirmed", "pending", "completed", "cancelled"] as const).map((st) => (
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

      {loading ? (
        <div className="rounded-xl border border-black/[0.08] bg-white p-10 text-center text-[13px] text-[var(--text-muted)]">
          Loading bookings…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-black/[0.08] bg-white px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-[#2563eb]">
            <CalendarCheck className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h3 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)]">
            No bookings yet
          </h3>
          <p className="mt-1 max-w-[320px] text-[12.5px] text-[var(--text-muted)]">
            Add an appointment manually or let your WhatsApp & Instagram AI assistant book open slots.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full min-w-[700px] text-left text-[13px]">
            <thead className="border-b border-black/[0.06] bg-slate-50/80 text-[12px] font-medium text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Date & Slot</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="font-medium text-[var(--text-primary)]">{b.customerName}</div>
                    {b.customerPhone && (
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">
                        {b.customerPhone}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{b.service}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-primary)] tabular-nums">
                    {b.date} · {b.timeSlot}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{b.channel}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for ${b.customerName}`}
                      value={b.status}
                      onChange={(e) => void handleStatusChange(b.id, e.target.value as BookingStatus)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium capitalize outline-none ${STATUS_STYLE[b.status].cls}`}
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      aria-label={`Delete ${b.customerName}`}
                      onClick={() => void handleDelete(b.id)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-booking-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleCreateBooking}
            className="w-full max-w-md space-y-4 rounded-xl border border-black/[0.08] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 id="new-booking-title" className="text-[16px] font-semibold text-[var(--text-primary)]">
                New booking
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
                <label htmlFor="bk-name" className="mb-1 block text-[12px] font-medium">
                  Customer name
                </label>
                <input
                  id="bk-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ananya Reddy"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bk-phone" className="mb-1 block text-[12px] font-medium">
                    Phone / Handle
                  </label>
                  <input
                    id="bk-phone"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98480..."
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label htmlFor="bk-channel" className="mb-1 block text-[12px] font-medium">
                    Channel
                  </label>
                  <select
                    id="bk-channel"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as BookingItem["channel"])}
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
                <label htmlFor="bk-service" className="mb-1 block text-[12px] font-medium">
                  Service
                </label>
                <input
                  id="bk-service"
                  required
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  placeholder="Dental Consultation"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bk-date" className="mb-1 block text-[12px] font-medium">
                    Date
                  </label>
                  <input
                    id="bk-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-2.5 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label htmlFor="bk-slot" className="mb-1 block text-[12px] font-medium">
                    Time slot
                  </label>
                  <input
                    id="bk-slot"
                    required
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    placeholder="10:30 AM"
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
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
                Save booking
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
