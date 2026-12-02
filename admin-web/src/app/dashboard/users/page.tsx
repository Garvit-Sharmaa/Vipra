"use client";

import { useEffect, useState } from "react";
import {
  adminApi,
  AdminUserAccount,
  AccountStatusType,
  UserRoleType,
} from "@/lib/api";

const ROLES: UserRoleType[] = ["MEMBER", "VERIFIER", "ADMIN", "SUPER_ADMIN"];
const STATUSES: AccountStatusType[] = ["ACTIVE", "DEACTIVATION_REQUESTED", "DEACTIVATED"];

export default function UsersManagementPage() {
  const [users, setUsers] = useState<AdminUserAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminApi
      .listUsers({
        q: query.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        page: 1,
        pageSize: 50,
      })
      .then((data) => {
        if (!active) return;
        setUsers(data.items);
        setTotal(data.total);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Access denied. Only SUPER_ADMIN accounts can manage roles."
        );
        setUsers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, roleFilter, statusFilter, reloadKey]);

  const handleRoleChange = async (accountId: string, newRole: UserRoleType) => {
    setSavingId(accountId);
    setError("");
    try {
      await adminApi.updateUserRole(accountId, newRole);
      setLoading(true);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setSavingId(null);
    }
  };

  const handleStatusChange = async (accountId: string, newStatus: AccountStatusType) => {
    setSavingId(accountId);
    setError("");
    try {
      await adminApi.updateUserStatus(accountId, newStatus);
      setLoading(true);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account status");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Users &amp; Role Governance</h1>
        <p className="text-slate-400 text-sm mt-1">
          SUPER_ADMIN control panel to assign Verifier/Admin roles and process account deactivations ({total} total).
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search phone, name, or Member ID…"
          className="flex-1 min-w-56 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
        >
          <option value="">All Roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
            <tr>
              <th className="px-4 py-3">Member / Phone</th>
              <th className="px-4 py-3">Member ID</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Account Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                  Loading accounts…
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No accounts match the current filters.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="text-white font-medium">{u.fullName ?? "Unregistered Profile"}</div>
                    <div className="text-slate-400 text-xs">{u.mobile}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-purple-300 text-xs">
                    {u.memberId ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={savingId === u.id}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as UserRoleType)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${
                        u.status === "ACTIVE"
                          ? "bg-green-500/20 text-green-300"
                          : u.status === "DEACTIVATION_REQUESTED"
                          ? "bg-yellow-500/20 text-yellow-300"
                          : "bg-red-500/20 text-red-300"
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.status === "DEACTIVATED" ? (
                      <button
                        disabled={savingId === u.id}
                        onClick={() => handleStatusChange(u.id, "ACTIVE")}
                        className="text-xs px-3 py-1.5 rounded-lg bg-green-600/20 text-green-300 hover:bg-green-600/30 disabled:opacity-50"
                      >
                        Reactivate
                      </button>
                    ) : (
                      <button
                        disabled={savingId === u.id}
                        onClick={() => handleStatusChange(u.id, "DEACTIVATED")}
                        className="text-xs px-3 py-1.5 rounded-lg bg-red-600/20 text-red-300 hover:bg-red-600/30 disabled:opacity-50"
                      >
                        Deactivate
                      </button>
                    )}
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
