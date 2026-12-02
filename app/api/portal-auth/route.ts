import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";

const COOKIE_NAME = "billmaaf_portal_session";

function getExpectedToken(pin: string) {
  return createHash("sha256").update(`billmaaf-portal:${pin}`).digest("hex");
}

export async function GET(req: NextRequest) {
  const configuredPin = process.env.PORTAL_PIN?.trim();
  if (!configuredPin) {
    return NextResponse.json({ unlocked: false }, { status: 200 });
  }

  const cookieToken = req.cookies.get(COOKIE_NAME)?.value;
  const unlocked = cookieToken === getExpectedToken(configuredPin);

  return NextResponse.json({ unlocked }, { status: 200 });
}

export async function POST(req: NextRequest) {
  const configuredPin = process.env.PORTAL_PIN?.trim();
  if (!configuredPin) {
    return NextResponse.json(
      { error: "PORTAL_PIN is not configured on the server." },
      { status: 500 }
    );
  }

  let enteredPin = "";
  try {
    const body = await req.json();
    enteredPin = String(body?.pin ?? "").trim();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (enteredPin !== configuredPin) {
    return NextResponse.json({ error: "Incorrect PIN." }, { status: 401 });
  }

  const res = NextResponse.json({ unlocked: true }, { status: 200 });
  res.cookies.set(COOKIE_NAME, getExpectedToken(configuredPin), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ unlocked: false }, { status: 200 });
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return res;
}