"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { adminApi, MemberSummary } from "@/lib/api";

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  VERIFIED: "bg-green-500/20 text-green-300 border-green-500/30",
  NEEDS_UPDATE: "bg-red-500/20 text-red-300 border-red-500/30",
  DRAFT: "bg-slate-500/20 text-slate-300 border-slate-500/30",
};

export default function SearchMembersPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchTrigger, setSearchTrigger] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const filters: Record<string, string> = {};
    if (status) filters.status = status;
    if (stateFilter.trim()) filters.state = stateFilter.trim();
    if (cityFilter.trim()) filters.city = cityFilter.trim();

    adminApi
      .searchMembers(query.trim(), filters, page)
      .then((res) => {
        if (!active) return;
        setMembers(res.items);
        setTotal(res.total);
      })
      .catch(() => {
        if (!active) return;
        setMembers([]);
        setTotal(0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, searchTrigger, query, status, stateFilter, cityFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setSearchTrigger((n) => n + 1);
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white mb-1">Search Members</h1>
        <p className="text-slate-400 text-sm">
          Search and filter verified or pending member records by name, ID, location, or status.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-slate-900 border border-slate-800 rounded-xl p-4 mb-6 grid grid-cols-1 md:grid-cols-5 gap-3"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name or Member ID (e.g. VGF000001)"
          className="md:col-span-2 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
        >
          <option value="">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="VERIFIED">Verified</option>
          <option value="NEEDS_UPDATE">Needs Update</option>
          <option value="DRAFT">Draft</option>
        </select>
        <input
          type="text"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          placeholder="State"
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder="City"
            className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Search
          </button>
        </div>
      </form>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>{total} matching member{total === 1 ? "" : "s"}</span>
          <span>Page {page}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800 text-left">
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Member ID</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Name</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Location</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Profession</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Status</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Searching…
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No matching members found.
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.id} className="border-b border-slate-800/50 hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-mono text-sm text-purple-400">
                      {m.memberId ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-white">{m.fullName ?? "—"}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">
                      {[m.city, m.state].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-300">{m.profession ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-1 text-xs rounded-full border ${
                          STATUS_BADGE[m.profileStatus] ?? STATUS_BADGE.DRAFT
                        }`}
                      >
                        {m.profileStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/members/${m.id}`}
                        className="text-purple-400 hover:text-purple-300 text-sm"
                      >
                        View →
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
