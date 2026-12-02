"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminApi } from "@/lib/api";

interface Stats {
  totalMembers: number;
  pendingReview: number;
  verified: number;
  needsUpdate: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    adminApi
      .getStats()
      .then((data) => setStats(data))
      .catch(() => setStats({ totalMembers: 0, pendingReview: 0, verified: 0, needsUpdate: 0 }));
  }, []);

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Dashboard</h1>
        <p className="text-slate-400 text-sm">Overview of VIPRA Connect member registry</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total Members"
          value={stats?.totalMembers ?? "—"}
          icon="👥"
          color="from-purple-600 to-purple-700"
        />
        <StatCard
          label="Pending Review"
          value={stats?.pendingReview ?? "—"}
          icon="⏳"
          color="from-yellow-600 to-orange-600"
          href="/dashboard/review"
        />
        <StatCard
          label="Verified"
          value={stats?.verified ?? "—"}
          icon="✅"
          color="from-green-600 to-emerald-600"
        />
        <StatCard
          label="Needs Update"
          value={stats?.needsUpdate ?? "—"}
          icon="⚠️"
          color="from-red-600 to-rose-600"
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <QuickAction
          title="Review Queue"
          description="Review submitted member profiles and verify or request corrections"
          href="/dashboard/review"
          cta="Go to Review Queue →"
          accent="border-yellow-500/30 hover:border-yellow-500/60"
        />
        <QuickAction
          title="Search Members"
          description="Search and filter members by name, ID, location, status, or community"
          href="/dashboard/search"
          cta="Search Members →"
          accent="border-purple-500/30 hover:border-purple-500/60"
        />
      </div>

      {/* Architecture Reminder */}
      <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 text-blue-300 text-sm">
        <strong className="text-blue-200">🏛️ Phase 1 Scope Reminder:</strong> This admin portal handles
        member verification and search only. Job portal, matrimonial, marketplace, and six-pillar
        modules are Phase 2.
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color, href }: {
  label: string; value: number | string; icon: string;
  color: string; href?: string;
}) {
  const content = (
    <div className={`bg-gradient-to-br ${color} rounded-xl p-5 shadow-lg`}>
      <div className="text-2xl mb-2">{icon}</div>
      <div className="text-3xl font-bold text-white mb-1">{value}</div>
      <div className="text-white/70 text-sm">{label}</div>
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : <div>{content}</div>;
}

function QuickAction({ title, description, href, cta, accent }: {
  title: string; description: string; href: string; cta: string; accent: string;
}) {
  return (
    <Link href={href}
      className={`block bg-slate-900 border ${accent} rounded-xl p-6 hover:bg-slate-800 transition-all group`}>
      <h3 className="text-white font-semibold mb-2">{title}</h3>
      <p className="text-slate-400 text-sm mb-4">{description}</p>
      <span className="text-purple-400 text-sm group-hover:text-purple-300 transition-colors">{cta}</span>
    </Link>
  );
}
