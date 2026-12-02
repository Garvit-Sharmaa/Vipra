"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminApi, MemberSummary } from "@/lib/api";

const STATUS_CONFIG: Record<string, { label: string; classes: string }> = {
  SUBMITTED:    { label: "Submitted", classes: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30" },
  VERIFIED:     { label: "Verified",  classes: "bg-green-500/20 text-green-300 border-green-500/30" },
  NEEDS_UPDATE: { label: "Needs Update", classes: "bg-red-500/20 text-red-300 border-red-500/30" },
  DRAFT:        { label: "Draft",     classes: "bg-slate-500/20 text-slate-300 border-slate-500/30" },
};

export default function ReviewQueuePage() {
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    let active = true;
    adminApi
      .getReviewQueue(page, pageSize)
      .then((data) => {
        if (!active) return;
        setMembers(data.items);
        setTotal(data.total);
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
  }, [page]);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Review Queue</h1>
          <p className="text-slate-400 text-sm">
            {total > 0 ? `${total} submitted profiles awaiting review` : "Profiles submitted for verification"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-yellow-500/20 border border-yellow-500/30 text-yellow-300 text-xs rounded-full">
            SUBMITTED
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800 text-left">
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Member ID</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Name</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Location</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Profession</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Submitted</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                      Loading…
                    </div>
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <div className="text-4xl mb-3">📋</div>
                    <div className="text-slate-400 text-sm">
                      No profiles in the review queue.
                      <br />
                      <span className="text-slate-600 text-xs mt-1 block">
                        Connect the API to see submitted member profiles here.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                members.map((m) => {
                  const status = STATUS_CONFIG[m.profileStatus] ?? STATUS_CONFIG.DRAFT;
                  return (
                    <tr key={m.id} className="border-b border-slate-800/50 hover:bg-slate-800/50 transition-colors">
                      <td className="px-4 py-3">
                        <span className="text-purple-400 font-mono text-sm">{m.memberId ?? "—"}</span>
                      </td>
                      <td className="px-4 py-3 text-white text-sm font-medium">{m.fullName ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-400 text-sm">
                        {[m.city, m.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-sm">{m.profession ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs border ${status.classes}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">
                        {m.submittedAt ? new Date(m.submittedAt).toLocaleDateString("en-IN") : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/dashboard/members/${m.id}`}
                          className="text-purple-400 text-sm hover:text-purple-300 transition-colors"
                        >
                          Review →
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > pageSize && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800">
            <span className="text-slate-500 text-xs">
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 text-sm text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
              >
                ← Prev
              </button>
              <button
                onClick={() => setPage(p => p + 1)}
                disabled={page * pageSize >= total}
                className="px-3 py-1 text-sm text-slate-400 hover:text-white disabled:opacity-30 transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
