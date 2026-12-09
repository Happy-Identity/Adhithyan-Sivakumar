"use client"

import { useEffect, useRef, useState } from "react"
import CyclingPlaceholder from "./CyclingPlaceholder"
import SpeckleField from "./SpeckleField"
import { useRecorder } from "./useRecorder"

const REPLY_EXAMPLES = ["linkedin.com/in/you", "instagram.com/you", "@telegram", "name@mail.com", "+91 98765 43210"]

/** Vercel functions accept request bodies up to ~4.5 MB; keep inline attachments under that. */
const INLINE_LIMIT = 4 * 1024 * 1024

type Status = "idle" | "sending" | "sent" | "error"

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`

function MicIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="5.5" y="1.5" width="5" height="8.5" rx="2.5" stroke="currentColor" />
      <path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2" stroke="currentColor" strokeLinecap="round" />
    </svg>
  )
}

function VideoIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" />
      <circle cx="8" cy="8" r="2.5" stroke="currentColor" />
    </svg>
  )
}

function Crosses() {
  return (
    <>
      <span className="cross tl" />
      <span className="cross tr" />
      <span className="cross bl" />
      <span className="cross br" />
    </>
  )
}

export default function ContactForm() {
  const [name, setName] = useState("")
  const [replyTo, setReplyTo] = useState("")
  const [message, setMessage] = useState("")
  const [status, setStatus] = useState<Status>("idle")
  const [error, setError] = useState<string | null>(null)
  const rec = useRecorder()
  const liveRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (liveRef.current) liveRef.current.srcObject = rec.stream
  }, [rec.stream])

  const busy = status === "sending"
  const recording = rec.state === "recording" || rec.state === "requesting"

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (!name.trim() || !replyTo.trim()) {
      setError("Please add your name and where I should reply.")
      return
    }
    if (recording) {
      setError("Stop the recording first, then send.")
      return
    }
    if (!message.trim() && !rec.recording) {
      setError("Tell me about your project — write it, or record a voice or video note.")
      return
    }
    setStatus("sending")
    try {
      const fd = new FormData(e.currentTarget)
      if (rec.recording) {
        const r = rec.recording
        const filename = `${r.kind}-note-${Date.now()}.${r.ext}`
        let uploadedUrl: string | null = null
        try {
          const { upload } = await import("@vercel/blob/client")
          const blob = await upload(`recordings/${filename}`, r.blob, {
            access: "public",
            handleUploadUrl: "/api/upload",
            contentType: r.mime,
          })
          uploadedUrl = blob.url
        } catch {
          uploadedUrl = null
        }
        if (uploadedUrl) {
          fd.set("recordingUrl", uploadedUrl)
        } else if (r.blob.size <= INLINE_LIMIT) {
          fd.set("recording", new File([r.blob], filename, { type: r.mime }))
        } else {
          throw new Error("That recording is too large to send right now. Please record a shorter one or write your message.")
        }
        fd.set("recordingKind", r.kind)
        fd.set("recordingSeconds", String(r.seconds))
      }
      const res = await fetch("/api/contact", { method: "POST", body: fd })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.")
      setStatus("sent")
      setName("")
      setReplyTo("")
      setMessage("")
      rec.discard()
    } catch (err) {
      setStatus("error")
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.")
    }
  }

  const buttonLabel =
    status === "sending" ? "Sending…" : status === "sent" ? "Thank you — I’ll reply soon" : status === "error" ? "Try again" : "Get in touch"

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {/* Honeypot for bots — hidden from people */}
      <label className="sr-only" aria-hidden="true">
        Company
        <input name="company" tabIndex={-1} autoComplete="off" />
      </label>

      <div className="row">
        <label className="field name">
          <span className="sr-only">Name</span>
          <input
            className="input"
            name="name"
            placeholder="Name"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (status !== "sending") setStatus("idle")
            }}
          />
        </label>
        <label className="field reply">
          <span className="field-label">Reply to</span>
          <span className="divider" />
          <span className="input-wrap">
            <input
              className="input"
              name="replyTo"
              required
              maxLength={200}
              aria-label="Reply to: email, Telegram, phone or profile link"
              value={replyTo}
              onChange={(e) => {
                setReplyTo(e.target.value)
                if (status !== "sending") setStatus("idle")
              }}
            />
            <CyclingPlaceholder words={REPLY_EXAMPLES} hidden={replyTo.length > 0} />
          </span>
        </label>
      </div>

      <div className="framed message">
        <SpeckleField />
        <Crosses />
        <div className="message-head">
          <label className="message-label">
            <span className="sr-only">Tell me about your project</span>
            <textarea
              className="textarea"
              name="message"
              placeholder="Tell me about your project"
              maxLength={5000}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value)
                if (status !== "sending") setStatus("idle")
              }}
            />
          </label>
          <div className="rec-buttons">
            <button type="button" className="rec-btn" onClick={() => rec.start("voice")} disabled={recording || busy}>
              <MicIcon /> <span className="rec-label">Voice</span>
            </button>
            <button type="button" className="rec-btn" onClick={() => rec.start("video")} disabled={recording || busy}>
              <VideoIcon /> <span className="rec-label">Video</span>
            </button>
          </div>
        </div>

        {(rec.state !== "idle" || rec.error) && (
          <div className="recorder" aria-live="polite">
            {rec.error && rec.state === "idle" && <p className="form-error">{rec.error}</p>}

            {rec.kind === "video" && (rec.state === "recording" || rec.state === "requesting") && (
              <video ref={liveRef} className="video-preview" autoPlay muted playsInline />
            )}

            {(rec.state === "recording" || rec.state === "requesting") && (
              <div className="recorder-bar">
                <span className="rec-status">
                  <span className="rec-dot" />
                  {rec.state === "requesting" ? "Starting…" : `Recording ${fmt(rec.seconds)} / ${fmt(rec.limit)}`}
                </span>
                {rec.kind === "voice" && (
                  <span className="levels" aria-hidden="true">
                    {rec.levels.map((l, i) => (
                      <span key={i} style={{ height: `${Math.max(8, l * 100)}%` }} />
                    ))}
                  </span>
                )}
                <span style={{ display: "flex", gap: 16 }}>
                  <button type="button" className="text-btn" onClick={rec.stop} disabled={rec.state !== "recording"}>
                    Stop
                  </button>
                  <button type="button" className="text-btn" onClick={rec.discard}>
                    Cancel
                  </button>
                </span>
              </div>
            )}

            {rec.state === "done" && rec.recording && (
              <>
                {rec.recording.kind === "video" ? (
                  <video className="video-preview" src={rec.recording.url} controls playsInline />
                ) : (
                  <audio className="audio-preview" src={rec.recording.url} controls />
                )}
                <div className="recorder-bar">
                  <span className="rec-status">
                    {rec.recording.kind === "video" ? "Video" : "Voice"} note · {fmt(rec.recording.seconds)}
                  </span>
                  <span style={{ display: "flex", gap: 16 }}>
                    <button type="button" className="text-btn" onClick={() => rec.start(rec.recording!.kind)}>
                      Re-record
                    </button>
                    <button type="button" className="text-btn" onClick={rec.discard}>
                      Remove
                    </button>
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <p className="hint">Write it, or tap Voice or Video to say it</p>

      <button type="submit" className={`submit${status === "error" ? " error" : ""}`} disabled={busy} aria-live="polite">
        {buttonLabel}
      </button>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="consent">
          By sending, you agree to the <a href="/privacy">privacy policy</a>.
        </p>
      )}
    </form>
  )
}
