"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminApi, MemberSummary } from "@/lib/api";

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  VERIFIED: "bg-green-500/20 text-green-300 border-green-500/30",
  NEEDS_UPDATE: "bg-red-500/20 text-red-300 border-red-500/30",
  DRAFT: "bg-slate-500/20 text-slate-300 border-slate-500/30",
};

export default function AllMembersPage() {
  const [status, setStatus] = useState("");
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const pageSize = 20;

  useEffect(() => {
    let active = true;
    adminApi
      .getMembers(status, page, pageSize)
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
  }, [status, page]);

  const handleExport = async () => {
    setExporting(true);
    setExportError("");
    try {
      const qs = status ? `?status=${encodeURIComponent(status)}` : "";
      const res = await fetch(`/api/proxy/admin/members/export/csv${qs}`, {
        credentials: "include",
      });
      if (res.status === 401) {
        window.location.replace("/");
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Export failed (HTTP ${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vipra-members-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setExportError(e instanceof Error ? e.message : "Export failed (Admin role required)");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">All Members</h1>
          <p className="text-slate-400 text-sm">{total} total member records</p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={status}
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setStatus(e.target.value);
            }}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="VERIFIED">Verified</option>
            <option value="NEEDS_UPDATE">Needs Update</option>
            <option value="DRAFT">Draft</option>
          </select>

          <button
            onClick={handleExport}
            disabled={exporting}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
          {exportError}
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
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
                    Loading members…
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No members found.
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

        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <button
            disabled={page <= 1}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
            className="px-3 py-1 rounded bg-slate-800 disabled:opacity-40"
          >
            Previous
          </button>
          <span>Page {page}</span>
          <button
            disabled={page * pageSize >= total}
            onClick={() => {
              setLoading(true);
              setPage((p) => p + 1);
            }}
            className="px-3 py-1 rounded bg-slate-800 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

