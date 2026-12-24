"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus, Package, Search, Trash2, Upload, X } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";

type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: StockStatus;
  photoName?: string;
}

const STOCK_LABEL: Record<StockStatus, { label: string; cls: string }> = {
  in_stock: { label: "In stock", cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
  low_stock: { label: "Low stock", cls: "bg-amber-50 text-amber-700 border-amber-200/80" },
  out_of_stock: { label: "Out of stock", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

export function CatalogView() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<"all" | StockStatus>("all");
  const [notice, setNotice] = useState<string | null>(null);

  // Add product modal
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState<StockStatus>("in_stock");

  const photoInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const loadProducts = useCallback(async () => {
    try {
      const user = getFirebaseAuth()?.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch("/api/catalog", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { products?: CatalogProduct[] };
      if (data.products) setProducts(data.products);
    } catch {
      // Keep local view functional
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.category.trim()) set.add(p.category.trim());
    }
    return Array.from(set).sort();
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
      if (stockFilter !== "all" && p.stock !== stockFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, stockFilter]);

  async function handleAddProduct(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const payload = {
      name: cleanName,
      sku: sku.trim() || `SKU-${String(products.length + 1).padStart(3, "0")}`,
      category: category.trim() || "General",
      price: Number(price) || 0,
      stock,
    };

    const user = getFirebaseAuth()?.currentUser;
    if (user) {
      const token = await user.getIdToken();
      const res = await fetch("/api/catalog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { products?: CatalogProduct[] };
        if (data.products?.[0]) {
          setProducts((prev) => [data.products![0], ...prev]);
          setNotice(`Saved "${data.products[0].name}" to Firestore.`);
        }
      }
    } else {
      const item: CatalogProduct = { id: `prod-${Date.now()}`, ...payload };
      setProducts((prev) => [item, ...prev]);
      setNotice(`Added "${item.name}" locally (sign in to persist to Firestore).`);
    }

    setName("");
    setSku("");
    setCategory("");
    setPrice("");
    setStock("in_stock");
    setModalOpen(false);
  }

  function handleUploadPhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setNotice(
      `Selected ${files.length} photo${files.length === 1 ? "" : "s"}. Connect Cloudflare R2 in apps/web/.env.local to store them permanently.`
    );
    e.target.value = "";
  }

  function handleImportCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        setNotice("The selected CSV file is empty.");
        return;
      }
      const startIndex = lines[0].toLowerCase().includes("name") ? 1 : 0;
      const imported: CatalogProduct[] = [];
      for (let i = startIndex; i < lines.length; i += 1) {
        const cols = lines[i].split(",").map((c) => c.trim());
        const itemName = cols[0];
        if (!itemName) continue;
        imported.push({
          id: `csv-${Date.now()}-${i}`,
          name: itemName,
          sku: cols[1] || `SKU-${i}`,
          category: cols[2] || "Imported",
          price: Number(cols[3]) || 0,
          stock: "in_stock",
        });
      }
      if (imported.length === 0) {
        setNotice("No valid product rows found. Use columns: name, sku, category, price.");
      } else {
        setProducts((prev) => [...imported, ...prev]);
        setNotice(`Imported ${imported.length} products from ${file.name}.`);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-[24px] font-semibold tracking-tight text-[var(--text-primary)]">
          Catalog
        </h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          What you sell, with prices and stock. The bot answers customers from this list.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              id="catalog-search"
              name="catalogSearch"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, SKU or category"
              className="h-9 w-64 rounded-lg border border-black/[0.1] bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-[var(--text-muted)] outline-none focus:border-[#2563eb]"
            />
          </div>

          <select
            id="catalog-category-filter"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-black/[0.1] bg-white px-3 text-[12.5px] font-medium text-slate-800 outline-none focus:border-[#2563eb]"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            id="catalog-stock-filter"
            aria-label="Filter by stock status"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as "all" | StockStatus)}
            className="h-9 rounded-lg border border-black/[0.1] bg-white px-3 text-[12.5px] font-medium text-slate-800 outline-none focus:border-[#2563eb]"
          >
            <option value="all">All stock</option>
            <option value="in_stock">In stock</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </select>

          <span className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
            {filtered.length} of {products.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleUploadPhotos}
          />
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportCsv}
          />
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/[0.1] bg-white px-3 text-[12.5px] font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            <ImagePlus className="h-3.5 w-3.5 text-slate-600" strokeWidth={1.75} />
            <span>Upload photos</span>
          </button>
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/[0.1] bg-white px-3 text-[12.5px] font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5 text-slate-600" strokeWidth={1.75} />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-9 items-center rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
          >
            Add product
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/80 px-3.5 py-2 text-[12.5px] font-medium text-blue-800">
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setNotice(null)}
            className="text-blue-600 hover:text-blue-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Card */}
      {products.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-black/[0.08] bg-white px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-[#2563eb]">
            <Package className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h3 className="mt-4 text-[15px] font-semibold text-[var(--text-primary)]">
            No products yet
          </h3>
          <p className="mt-1 max-w-[300px] text-[12.5px] leading-relaxed text-[var(--text-muted)]">
            Add products or import a spreadsheet, so the bot can answer on price and availability.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/[0.08] bg-white">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="border-b border-black/[0.06] bg-slate-50/80 text-[12px] font-medium text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {filtered.map((item) => {
                const badge = STOCK_LABEL[item.stock];
                return (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{item.name}</td>
                    <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-secondary)]">
                      {item.sku}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{item.category}</td>
                    <td className="px-4 py-3 text-right font-mono font-medium text-[var(--text-primary)] tabular-nums">
                      ₹{item.price.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Delete ${item.name}`}
                        onClick={() => {
                          setProducts((prev) => prev.filter((p) => p.id !== item.id));
                          const user = getFirebaseAuth()?.currentUser;
                          if (user && !item.id.startsWith("prod-") && !item.id.startsWith("csv-")) {
                            void user.getIdToken().then((token) =>
                              fetch(`/api/catalog?id=${encodeURIComponent(item.id)}`, {
                                method: "DELETE",
                                headers: { Authorization: `Bearer ${token}` },
                              })
                            );
                          }
                        }}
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

      {/* Add Product Dialog */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-product-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleAddProduct}
            className="w-full max-w-md space-y-4 rounded-xl border border-black/[0.08] bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 id="add-product-title" className="text-[16px] font-semibold text-[var(--text-primary)]">
                Add product
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-[var(--text-muted)] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="prod-name" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                  Product name
                </label>
                <input
                  id="prod-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Vitamin C Serum 30ml"
                  className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-sku" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    SKU
                  </label>
                  <input
                    id="prod-sku"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="SKU-001"
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label htmlFor="prod-category" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    Category
                  </label>
                  <input
                    id="prod-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Skincare"
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prod-price" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    Price (₹)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="899"
                    className="h-9 w-full rounded-lg border border-black/[0.1] px-3 text-[13px] outline-none focus:border-[#2563eb]"
                  />
                </div>
                <div>
                  <label htmlFor="prod-stock" className="mb-1 block text-[12px] font-medium text-[var(--text-primary)]">
                    Stock status
                  </label>
                  <select
                    id="prod-stock"
                    value={stock}
                    onChange={(e) => setStock(e.target.value as StockStatus)}
                    className="h-9 w-full rounded-lg border border-black/[0.1] bg-white px-2.5 text-[13px] outline-none focus:border-[#2563eb]"
                  >
                    <option value="in_stock">In stock</option>
                    <option value="low_stock">Low stock</option>
                    <option value="out_of_stock">Out of stock</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-black/[0.06] pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-black/[0.1] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#2563eb] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8]"
              >
                Save product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
