import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearAuthCookies,
  getApiBaseUrl,
  setAuthCookies,
} from "@/lib/bff-cookies";

const ALLOWED_PREFIXES = ["admin", "master-data", "health"];

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (!path || path.length === 0 || !ALLOWED_PREFIXES.includes(path[0])) {
    return NextResponse.json({ message: "Forbidden proxy path" }, { status: 403 });
  }

  const targetUrl = `${getApiBaseUrl()}/${path.join("/")}${request.nextUrl.search}`;
  const method = request.method;
  const rawBody =
    method === "GET" || method === "HEAD" ? undefined : await request.text();

  const forward = (token?: string) =>
    fetch(targetUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: rawBody || undefined,
    });

  let accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  let upstream = await forward(accessToken);
  let rotatedTokens: { accessToken: string; refreshToken?: string } | null = null;

  // Transparent server-side 401 refresh using HttpOnly refresh token cookie
  if (upstream.status === 401) {
    const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
    if (refreshToken) {
      const refreshRes = await fetch(`${getApiBaseUrl()}/auth/token/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (refreshRes.ok) {
        const refreshed = await refreshRes.json().catch(() => null);
        if (refreshed?.accessToken) {
          accessToken = refreshed.accessToken;
          rotatedTokens = {
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
          };
          upstream = await forward(accessToken);
        }
      }
    }
  }

  const responseHeaders: Record<string, string> = {
    "Content-Type": upstream.headers.get("content-type") ?? "application/json",
  };
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) {
    responseHeaders["Content-Disposition"] = disposition;
  }

  // Stream response body directly (O(1) RAM for large 1-lakh+ CSV exports)
  const response = new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });

  if (rotatedTokens) {
    setAuthCookies(response, rotatedTokens.accessToken, rotatedTokens.refreshToken);
  } else if (upstream.status === 401) {
    clearAuthCookies(response);
  }

  return response;
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
