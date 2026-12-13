import { NextResponse } from "next/server"

type InquiryMode = "contact" | "demo"
type InquiryPayload = Record<string, unknown>

function readText(payload: InquiryPayload, key: string, maxLength: number, required = false): string | null {
  const value = payload[key]
  if (value === undefined && !required) return ""
  if (typeof value !== "string") return null

  const text = value.trim()
  return text.length <= maxLength ? text : null
}

export async function POST(request: Request) {
  let payload: InquiryPayload

  try {
    const body: unknown = await request.json()
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 })
    }
    payload = body as InquiryPayload
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 })
  }

  const mode = payload.mode
  if (mode !== "contact" && mode !== "demo") {
    return NextResponse.json({ error: "Invalid inquiry type." }, { status: 400 })
  }

  const fullName = readText(payload, "full-name", 120, true)
  const schoolName = readText(payload, "school-name", 180, true)
  const email = readText(payload, "email", 254, true)
  const phone = readText(payload, "phone", 40)
  const message = readText(payload, "message", 4000, mode === "contact")
  const classRange = readText(payload, "class-range", 80, mode === "demo")
  const preferredTime = readText(payload, "preferred-time", 80)
  const notes = readText(payload, "notes", 4000)

  if ([fullName, schoolName, email, phone, message, classRange, preferredTime, notes].some((value) => value === null)) {
    return NextResponse.json({ error: "Please check the fields and try again." }, { status: 400 })
  }
  if (!fullName || !schoolName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please provide your name, school, and a valid email address." }, { status: 400 })
  }
  if (mode === "contact" && !message) {
    return NextResponse.json({ error: "Please include a message." }, { status: 400 })
  }
  if (mode === "demo" && !classRange) {
    return NextResponse.json({ error: "Please select a class range." }, { status: 400 })
  }

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "")
  const secretKey = process.env.SUPABASE_SECRET_KEY
  if (!supabaseUrl || !secretKey) {
    console.error("Supabase inquiry configuration is missing.")
    return NextResponse.json({ error: "Unable to submit your request right now." }, { status: 500 })
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/inquiries`, {
      method: "POST",
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        inquiry_type: mode,
        full_name: fullName,
        school_name: schoolName,
        email,
        phone,
        message,
        class_range: classRange,
        preferred_time: preferredTime,
        notes,
      }),
      cache: "no-store",
    })

    if (!response.ok) {
      console.error(`Supabase inquiry insert failed with status ${response.status}.`)
      return NextResponse.json({ error: "Unable to submit your request right now." }, { status: 502 })
    }

    return new Response(null, { status: 201 })
  } catch {
    console.error("Supabase inquiry request failed.")
    return NextResponse.json({ error: "Unable to submit your request right now." }, { status: 502 })
  }
}
