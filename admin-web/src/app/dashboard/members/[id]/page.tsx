"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { adminApi, MemberDetail } from "@/lib/api";

export default function MemberDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-64 text-slate-400">
          Loading member profile…
        </div>
      }
    >
      <MemberDetailContent />
    </Suspense>
  );
}

function MemberDetailContent() {
  const params = useParams();
  const router = useRouter();
  const memberId = params?.id as string;

  const [member, setMember] = useState<MemberDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    adminApi.getMemberDetail(memberId)
      .then(setMember)
      .catch(() => setMember(null))
      .finally(() => setLoading(false));
  }, [memberId]);

  const handleVerify = async () => {
    setActionLoading(true);
    setError("");
    try {
      await adminApi.updateMemberStatus(memberId, "VERIFIED");
      setSuccess("✅ Profile marked as VIPRA Verified successfully.");
      setTimeout(() => router.push("/dashboard/review"), 2000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to verify profile");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestUpdate = async () => {
    if (!reason.trim()) { setError("Please provide a reason for requesting an update."); return; }
    setActionLoading(true);
    setError("");
    try {
      await adminApi.updateMemberStatus(memberId, "NEEDS_UPDATE", reason);
      setSuccess("📝 Update request sent to member.");
      setTimeout(() => router.push("/dashboard/review"), 2000);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to verify profile");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-slate-400">
      <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mr-2" />
      Loading member profile…
    </div>
  );

  if (!member) return (
    <div className="p-8 text-center text-slate-400">
      <div className="text-4xl mb-3">❌</div>
      Member not found or API not connected.
    </div>
  );

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Back */}
      <button onClick={() => router.back()} className="text-slate-400 hover:text-white text-sm mb-6 flex items-center gap-1 transition-colors">
        ← Back to Queue
      </button>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">{member.fullName ?? "—"}</h1>
          <div className="flex items-center gap-3">
            <span className="text-purple-400 font-mono text-sm">{member.memberId ?? "No ID yet"}</span>
            <StatusBadge status={member.profileStatus} />
          </div>
        </div>
        <div className="text-right text-xs text-slate-500">
          <div>Submitted: {member.submittedAt ? new Date(member.submittedAt).toLocaleDateString("en-IN") : "—"}</div>
          <div>Joined: {new Date(member.createdAt).toLocaleDateString("en-IN")}</div>
        </div>
      </div>

      {/* Success / Error */}
      {success && <div className="mb-4 p-3 bg-green-500/20 border border-green-500/30 rounded-lg text-green-300 text-sm">{success}</div>}
      {error && <div className="mb-4 p-3 bg-red-500/20 border border-red-500/30 rounded-lg text-red-300 text-sm">{error}</div>}

      {/* Profile Sections */}
      <div className="space-y-4 mb-8">
        <Section title="Identity">
          <Field label="Full Name" value={member.fullName} />
          <Field label="Mobile" value={member.mobile} sensitive />
          <Field label="Email" value={member.email} sensitive />
          <Field label="Gender" value={member.gender} />
        </Section>

        <Section title="Location">
          <Field label="City" value={member.city} />
          <Field label="State" value={member.state} />
        </Section>

        <Section title="Community & Organization">
          <Field label="Community" value={member.community} />
          {member.organizations?.length > 0 && (
            <div>
              <span className="text-slate-500 text-xs">Organizations</span>
              <ul className="mt-1 space-y-1">
                {member.organizations.map((o, i) => (
                  <li key={i} className="text-slate-300 text-sm">
                    {o.organizationName} {o.role ? `— ${o.role}` : ""} {o.isOfficeBearer ? "(Office Bearer)" : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>

        <Section title="Professional">
          <Field label="Profession" value={member.profession} />
          <Field label="Work Status" value={member.workStatus} />
        </Section>
      </div>

      {/* Verifier Actions — only show for SUBMITTED or NEEDS_UPDATE */}
      {(member.profileStatus === "SUBMITTED" || member.profileStatus === "NEEDS_UPDATE") && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h3 className="text-white font-semibold mb-4">Verifier Actions</h3>

          {!showRejectForm ? (
            <div className="flex gap-3">
              <button
                onClick={handleVerify}
                disabled={actionLoading}
                className="px-5 py-2.5 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-semibold disabled:opacity-50 transition-colors"
              >
                {actionLoading ? "Processing…" : "✅ Mark as Verified"}
              </button>
              <button
                onClick={() => setShowRejectForm(true)}
                className="px-5 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-semibold transition-colors"
              >
                📝 Request Update
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe what the member needs to update (e.g., 'Please provide your correct city of residence')"
                rows={3}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-purple-500 resize-none"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleRequestUpdate}
                  disabled={actionLoading || !reason.trim()}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-lg text-sm font-semibold disabled:opacity-50 transition-colors"
                >
                  {actionLoading ? "Sending…" : "Send Update Request"}
                </button>
                <button
                  onClick={() => { setShowRejectForm(false); setReason(""); setError(""); }}
                  className="px-4 py-2 text-slate-400 hover:text-white text-sm transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <p className="mt-3 text-xs text-slate-600">
            Verification status change is recorded in the audit log with your identity and timestamp.
          </p>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
      <h3 className="text-slate-300 font-semibold text-sm mb-3 uppercase tracking-wider">{title}</h3>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

function Field({ label, value, sensitive }: { label: string; value?: string | null; sensitive?: boolean }) {
  return (
    <div>
      <div className="text-slate-500 text-xs mb-0.5">{label}</div>
      <div className={`text-sm ${sensitive ? "text-slate-400" : "text-white"}`}>
        {value ?? <span className="text-slate-600 italic">Not provided</span>}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cfg: Record<string, string> = {
    SUBMITTED:    "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
    VERIFIED:     "bg-green-500/20 text-green-300 border-green-500/30",
    NEEDS_UPDATE: "bg-red-500/20 text-red-300 border-red-500/30",
    DRAFT:        "bg-slate-500/20 text-slate-300 border-slate-500/30",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs border ${cfg[status] ?? cfg.DRAFT}`}>
      {status.replace("_", " ")}
    </span>
  );
}
