"use client";

import { useEffect, useState } from "react";
import { adminApi, AuditLogEntry } from "@/lib/api";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    adminApi
      .getAuditLogs(page, 25)
      .then((res) => {
        if (!active) return;
        setLogs(res.items);
        setTotal(res.total);
      })
      .catch(() => {
        if (!active) return;
        setLogs([]);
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
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white mb-1">Audit Logs</h1>
        <p className="text-slate-400 text-sm">
          Immutable record of administrative actions ({total} total events)
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800 text-left">
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Time</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Action</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Target</th>
                <th className="px-4 py-3 text-slate-400 text-xs font-medium uppercase">Actor Role</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    Loading audit logs…
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-800/50">
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {new Date(log.occurredAt).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-purple-300">{log.action}</td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      {log.targetType}: <span className="font-mono">{log.targetId}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {log.actor?.role ?? "SYSTEM"}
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
            disabled={page * 25 >= total}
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
