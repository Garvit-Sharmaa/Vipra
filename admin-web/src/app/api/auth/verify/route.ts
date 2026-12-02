import { NextRequest, NextResponse } from "next/server";
import { getApiBaseUrl, setAuthCookies } from "@/lib/bff-cookies";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const upstream = await fetch(`${getApiBaseUrl()}/auth/otp/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok || !data?.accessToken) {
    return NextResponse.json(data, { status: upstream.status });
  }

  // Never expose raw JWTs to browser JavaScript — store solely in HttpOnly cookies
  const response = NextResponse.json(
    { ok: true, isNewAccount: Boolean(data.isNewAccount) },
    { status: 200 }
  );
  setAuthCookies(response, data.accessToken, data.refreshToken);
  return response;
}
