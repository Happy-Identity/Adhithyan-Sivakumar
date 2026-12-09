import { NextResponse } from "next/server"

export const runtime = "nodejs"

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)

function str(v: FormDataEntryValue | null, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : ""
}

/**
 * Receives the contact form and emails it to you via Resend (https://resend.com).
 * Env: RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL (a sender on a domain verified in Resend).
 */
export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY
  const to = process.env.CONTACT_TO_EMAIL
  const from = process.env.CONTACT_FROM_EMAIL || "Portfolio contact <onboarding@resend.dev>"
  if (!apiKey || !to) {
    return NextResponse.json({ error: "The contact form isn’t set up yet. Please reach out by email instead." }, { status: 500 })
  }

  let fd: FormData
  try {
    fd = await request.formData()
  } catch {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 })
  }

  // Honeypot: real people never fill this in
  if (str(fd.get("company"), 200)) return NextResponse.json({ ok: true })

  const name = str(fd.get("name"), 120)
  const replyTo = str(fd.get("replyTo"), 200)
  const message = str(fd.get("message"), 5000)
  const recordingUrl = str(fd.get("recordingUrl"), 1000)
  const recordingKind = str(fd.get("recordingKind"), 10) === "video" ? "video" : "voice"
  const recordingSeconds = Number(str(fd.get("recordingSeconds"), 6)) || 0
  const file = fd.get("recording")

  if (!name || !replyTo) return NextResponse.json({ error: "Please add your name and where I should reply." }, { status: 400 })
  const hasFile = file instanceof File && file.size > 0
  const validUrl = /^https:\/\/[a-z0-9.-]+\.public\.blob\.vercel-storage\.com\//i.test(recordingUrl)
  if (!message && !hasFile && !validUrl) {
    return NextResponse.json({ error: "Please write a message or record a note." }, { status: 400 })
  }

  const attachments: { filename: string; content: string }[] = []
  if (hasFile) {
    const f = file as File
    if (f.size > 4.5 * 1024 * 1024) return NextResponse.json({ error: "That recording is too large." }, { status: 413 })
    if (!/^(audio|video)\//.test(f.type)) return NextResponse.json({ error: "Unsupported recording type." }, { status: 400 })
    attachments.push({ filename: f.name.replace(/[^\w.-]/g, "_"), content: Buffer.from(await f.arrayBuffer()).toString("base64") })
  }

  const recLine =
    validUrl || hasFile
      ? `${recordingKind === "video" ? "Video" : "Voice"} note (${Math.floor(recordingSeconds / 60)}:${String(recordingSeconds % 60).padStart(2, "0")})`
      : ""

  const html = `
    <div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#342d26">
      <p><strong>Name:</strong> ${esc(name)}<br/><strong>Reply to:</strong> ${esc(replyTo)}</p>
      ${message ? `<p style="white-space:pre-wrap">${esc(message)}</p>` : ""}
      ${validUrl ? `<p><strong>${esc(recLine)}:</strong> <a href="${esc(recordingUrl)}">Listen / watch</a></p>` : ""}
      ${hasFile ? `<p><strong>${esc(recLine)}</strong> is attached.</p>` : ""}
    </div>`
  const text = [
    `Name: ${name}`,
    `Reply to: ${replyTo}`,
    "",
    message,
    validUrl ? `\n${recLine}: ${recordingUrl}` : "",
    hasFile ? `\n${recLine} attached.` : "",
  ].join("\n")

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: to.split(",").map((s) => s.trim()).filter(Boolean),
      subject: `New enquiry from ${name}${recLine ? ` · ${recLine}` : ""}`,
      html,
      text,
      ...(isEmail(replyTo) ? { reply_to: replyTo } : {}),
      ...(attachments.length ? { attachments } : {}),
    }),
  })

  if (!res.ok) {
    console.error("Resend error", res.status, await res.text().catch(() => ""))
    return NextResponse.json({ error: "Couldn’t send right now. Please try again in a moment." }, { status: 502 })
  }
  return NextResponse.json({ ok: true })
}
