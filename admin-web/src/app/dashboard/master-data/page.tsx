"use client";

import { useEffect, useState } from "react";
import { adminApi, MasterDataItemDto } from "@/lib/api";

const CATEGORIES = [
  "states",
  "districts",
  "cities",
  "qualifications",
  "industries",
  "professions",
  "work-statuses",
  "communities",
  "sub-communities",
  "organizations",
  "languages",
] as const;

export default function MasterDataPage() {
  const [category, setCategory] = useState<string>("states");
  const [items, setItems] = useState<MasterDataItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    adminApi
      .getMasterData(category)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [category, refreshTick]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await adminApi.createMasterData({
        category,
        name: name.trim(),
        nameHi: nameHi.trim() || undefined,
        code: code.trim() || undefined,
      });
      setName("");
      setNameHi("");
      setCode("");
      setMessage("Master data item added.");
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to create item");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setError("");
    setMessage("");
    try {
      await adminApi.updateMasterData(id, { isActive: false });
      setMessage("Item deactivated.");
      setLoading(true);
      setRefreshTick((t) => t + 1);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to update item");
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white mb-1">Master Data</h1>
        <p className="text-slate-400 text-sm">
          Manage reference dropdown values (states, cities, communities, organizations, professions)
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => {
              setLoading(true);
              setCategory(cat);
              setMessage("");
              setError("");
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              category === cat
                ? "bg-purple-600 text-white"
                : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-white"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-slate-900 border border-slate-800 rounded-xl p-4 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name (English) *"
          required
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <input
          type="text"
          value={nameHi}
          onChange={(e) => setNameHi(e.target.value)}
          placeholder="Name (Hindi, optional)"
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code (optional)"
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {submitting ? "Adding…" : `Add to ${category}`}
        </button>
      </form>

      {message && (
        <div className="mb-4 px-4 py-2 rounded-lg bg-green-500/10 border border-green-500/30 text-green-300 text-sm">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-800 text-left">
              <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Name</th>
              <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Hindi</th>
              <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Code</th>
              <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                  Loading {category}…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                  No active items in {category}.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="border-b border-slate-800/50">
                  <td className="px-4 py-3 text-sm text-white">{item.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{item.nameHi ?? "—"}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-400">{item.code ?? "—"}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleDeactivate(item.id)}
                      className="text-xs text-red-400 hover:text-red-300"
                    >
                      Deactivate
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

