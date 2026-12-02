"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReactNode } from "react";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col">
        {/* Logo */}
        <div className="p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-orange-400 flex items-center justify-center shadow-lg flex-shrink-0">
              <span className="text-white font-bold text-sm">V</span>
            </div>
            <div>
              <div className="text-white font-semibold text-sm leading-tight">VIPRA Connect</div>
              <div className="text-slate-400 text-xs">Admin Portal</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1">
          <NavItem href="/dashboard" label="Dashboard" icon="📊" />
          <NavItem href="/dashboard/review" label="Review Queue" icon="📋" />
          <NavItem href="/dashboard/members" label="All Members" icon="👥" />
          <NavItem href="/dashboard/search" label="Search" icon="🔍" />
          <div className="pt-4 border-t border-slate-800 mt-4 space-y-1">
            <NavItem href="/dashboard/users" label="Users & Roles" icon="🛡️" />
            <NavItem href="/dashboard/master-data" label="Master Data" icon="🗂️" />
            <NavItem href="/dashboard/audit" label="Audit Logs" icon="📜" />
          </div>
        </nav>

        {/* User */}
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
              router.push("/");
            }}
            className="w-full text-left text-slate-400 text-sm hover:text-white transition-colors flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-800"
          >
            <span>🚪</span> Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}

function NavItem({ href, label, icon }: {
  href: string; label: string; icon: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all text-sm group"
    >
      <span className="text-base">{icon}</span>
      <span className="flex-1">{label}</span>
    </Link>
  );
}
