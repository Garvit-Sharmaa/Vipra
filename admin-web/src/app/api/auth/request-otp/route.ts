import { NextRequest, NextResponse } from "next/server";
import { getApiBaseUrl } from "@/lib/bff-cookies";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const upstream = await fetch(`${getApiBaseUrl()}/auth/otp/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await upstream.json().catch(() => ({}));
  return NextResponse.json(data, { status: upstream.status });
}
