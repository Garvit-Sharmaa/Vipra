// Shared API client for VIPRA Connect Admin Portal
// All requests route through Next.js same-origin BFF (/api/proxy/*) which
// injects HttpOnly access tokens and transparently rotates expired sessions.

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`/api/proxy${normalizedPath}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.location.replace("/");
    }
    throw new Error("Session expired");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `HTTP ${res.status}`);
  }

  return res.json();
}

// ─── Admin API Types ──────────────────────────────────────────────────────────

export interface MemberSummary {
  id: string;
  memberId: string | null;
  fullName: string | null;
  profileStatus: "DRAFT" | "SUBMITTED" | "NEEDS_UPDATE" | "VERIFIED";
  accountStatus: "ACTIVE" | "DEACTIVATION_REQUESTED" | "DEACTIVATED";
  city: string | null;
  state: string | null;
  profession: string | null;
  submittedAt: string | null;
  createdAt: string;
}

export interface MemberDetail extends MemberSummary {
  mobile: string;
  email: string | null;
  gender: string | null;
  community: string | null;
  workStatus: string | null;
  qualificationId: string | null;
  organizations: { organizationName: string; role: string | null; isOfficeBearer: boolean }[];
}

export interface ReviewQueue {
  items: MemberSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminStats {
  totalMembers: number;
  pendingReview: number;
  verified: number;
  needsUpdate: number;
  draft: number;
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actor?: { id: string; role: string } | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown> | null;
  occurredAt: string;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MasterDataItemDto {
  id: string;
  name: string;
  nameHi?: string | null;
  code?: string | null;
  parentId?: string | null;
  isActive?: boolean;
}

export interface MasterDataResponse {
  category: string;
  items: MasterDataItemDto[];
}

export interface ExportMembersResponse {
  exportedAt: string;
  count: number;
  items: MemberSummary[];
}

export type UserRoleType = "MEMBER" | "VERIFIER" | "ADMIN" | "SUPER_ADMIN";
export type AccountStatusType = "ACTIVE" | "DEACTIVATION_REQUESTED" | "DEACTIVATED";

export interface AdminUserAccount {
  id: string;
  mobile: string;
  role: UserRoleType;
  status: AccountStatusType;
  mobileVerifiedAt: string | null;
  createdAt: string;
  memberId: string | null;
  fullName: string | null;
  profileStatus: string | null;
}

export interface AdminUserPage {
  items: AdminUserAccount[];
  total: number;
  page: number;
  pageSize: number;
}

// ─── Admin API Helpers ────────────────────────────────────────────────────────

export const adminApi = {
  getStats: () => apiFetch<AdminStats>("/admin/stats"),

  getMembers: (status = "", page = 1, pageSize = 20) =>
    apiFetch<ReviewQueue>(
      `/admin/members?${status ? `status=${encodeURIComponent(status)}&` : ""}page=${page}&pageSize=${pageSize}`
    ),

  getReviewQueue: (page = 1, pageSize = 20) =>
    apiFetch<ReviewQueue>(`/admin/members?status=SUBMITTED&page=${page}&pageSize=${pageSize}`),

  getMemberDetail: (memberId: string) =>
    apiFetch<MemberDetail>(`/admin/members/${memberId}`),

  updateMemberStatus: (memberId: string, status: "VERIFIED" | "NEEDS_UPDATE", reason?: string) =>
    apiFetch(`/admin/members/${memberId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, reason }),
    }),

  searchMembers: (query: string, filters: Record<string, string>, page = 1) =>
    apiFetch<ReviewQueue>(
      `/admin/members/search?q=${encodeURIComponent(query)}&${new URLSearchParams(filters).toString()}&page=${page}`
    ),

  exportMembers: (status = "") =>
    apiFetch<ExportMembersResponse>(
      `/admin/members/export${status ? `?status=${encodeURIComponent(status)}` : ""}`
    ),

  getAuditLogs: (page = 1, pageSize = 20) =>
    apiFetch<AuditLogPage>(`/admin/audit-logs?page=${page}&pageSize=${pageSize}`),

  getMasterData: (category: string) =>
    apiFetch<MasterDataResponse>(`/master-data/${encodeURIComponent(category)}`),

  createMasterData: (payload: {
    category: string;
    name: string;
    nameHi?: string;
    code?: string;
  }) =>
    apiFetch<MasterDataItemDto>("/admin/master-data", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateMasterData: (
    id: string,
    payload: { name?: string; nameHi?: string; code?: string; isActive?: boolean }
  ) =>
    apiFetch<MasterDataItemDto>(`/admin/master-data/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // SUPER_ADMIN User & Role Governance
  listUsers: (params: { q?: string; role?: string; status?: string; page?: number; pageSize?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.role) qs.set("role", params.role);
    if (params.status) qs.set("status", params.status);
    qs.set("page", String(params.page ?? 1));
    qs.set("pageSize", String(params.pageSize ?? 20));
    return apiFetch<AdminUserPage>(`/admin/users?${qs.toString()}`);
  },

  updateUserRole: (accountId: string, role: UserRoleType) =>
    apiFetch<{ id: string; role: UserRoleType; status: AccountStatusType }>(
      `/admin/users/${encodeURIComponent(accountId)}/role`,
      { method: "PATCH", body: JSON.stringify({ role }) }
    ),

  updateUserStatus: (accountId: string, status: AccountStatusType) =>
    apiFetch<{ id: string; role: UserRoleType; status: AccountStatusType }>(
      `/admin/users/${encodeURIComponent(accountId)}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) }
    ),
};
