"use client"

import { useCallback, useEffect, useRef, useState } from "react"

export type RecordingKind = "voice" | "video"

export type Recording = {
  kind: RecordingKind
  blob: Blob
  url: string
  mime: string
  ext: string
  seconds: number
}

type State = "idle" | "requesting" | "recording" | "done"

const LIMITS: Record<RecordingKind, number> = { voice: 180, video: 90 }

const TYPES: Record<RecordingKind, string[]> = {
  video: ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"],
  voice: ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"],
}

function pickType(kind: RecordingKind): string {
  if (typeof MediaRecorder === "undefined") return ""
  return TYPES[kind].find((t) => MediaRecorder.isTypeSupported(t)) ?? ""
}

function extFor(mime: string): string {
  if (mime.includes("mp4")) return mime.startsWith("audio") ? "m4a" : "mp4"
  if (mime.includes("ogg")) return "ogg"
  return "webm"
}

/** Records a voice note or a short video with the browser's MediaRecorder. */
export function useRecorder() {
  const [state, setState] = useState<State>("idle")
  const [kind, setKind] = useState<RecordingKind | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [levels, setLevels] = useState<number[]>(() => new Array(28).fill(0))
  const [error, setError] = useState<string | null>(null)
  const [recording, setRecording] = useState<Recording | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)

  const recRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const rafRef = useRef(0)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const startRef = useRef(0)
  const streamRef = useRef<MediaStream | null>(null)

  const supported = typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined"

  const cleanupStream = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    cancelAnimationFrame(rafRef.current)
    audioCtxRef.current?.close().catch(() => {})
    audioCtxRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setStream(null)
  }, [])

  const stop = useCallback(() => {
    const r = recRef.current
    if (r && r.state !== "inactive") r.stop()
  }, [])

  const start = useCallback(
    async (k: RecordingKind) => {
      setError(null)
      if (!supported) {
        setError("Recording isn’t supported in this browser. Please write your message instead.")
        return
      }
      if (recording) URL.revokeObjectURL(recording.url)
      setRecording(null)
      setKind(k)
      setState("requesting")
      let s: MediaStream
      try {
        s = await navigator.mediaDevices.getUserMedia(
          k === "video"
            ? { audio: true, video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } }
            : { audio: true },
        )
      } catch (e) {
        const name = (e as DOMException)?.name
        setError(
          name === "NotAllowedError"
            ? `Please allow ${k === "video" ? "camera and microphone" : "microphone"} access to record.`
            : `Couldn’t start the ${k === "video" ? "camera" : "microphone"}.`,
        )
        setState("idle")
        setKind(null)
        return
      }
      streamRef.current = s
      setStream(s)

      // Live input level meter
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        const ac = new AC()
        audioCtxRef.current = ac
        const an = ac.createAnalyser()
        an.fftSize = 256
        ac.createMediaStreamSource(s).connect(an)
        const data = new Uint8Array(an.frequencyBinCount)
        const tick = () => {
          an.getByteTimeDomainData(data)
          const step = Math.floor(data.length / 28)
          const next = new Array(28).fill(0).map((_, i) => {
            let peak = 0
            for (let j = 0; j < step; j++) peak = Math.max(peak, Math.abs(data[i * step + j] - 128))
            return Math.min(1, peak / 64)
          })
          setLevels(next)
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        /* level meter is optional */
      }

      const mime = pickType(k)
      const rec = new MediaRecorder(s, {
        ...(mime ? { mimeType: mime } : {}),
        audioBitsPerSecond: 64_000,
        ...(k === "video" ? { videoBitsPerSecond: 1_200_000 } : {}),
      })
      recRef.current = rec
      chunksRef.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data)
      }
      rec.onstop = () => {
        const type = rec.mimeType || mime || (k === "video" ? "video/webm" : "audio/webm")
        const blob = new Blob(chunksRef.current, { type })
        const secs = Math.round((performance.now() - startRef.current) / 1000)
        cleanupStream()
        if (blob.size === 0) {
          setState("idle")
          setKind(null)
          setError("Nothing was recorded. Please try again.")
          return
        }
        setRecording({ kind: k, blob, url: URL.createObjectURL(blob), mime: type.split(";")[0], ext: extFor(type), seconds: secs })
        setState("done")
      }
      startRef.current = performance.now()
      setSeconds(0)
      rec.start(1000)
      setState("recording")
      timerRef.current = setInterval(() => {
        const secs = Math.floor((performance.now() - startRef.current) / 1000)
        setSeconds(secs)
        if (secs >= LIMITS[k]) stop()
      }, 250)
    },
    [supported, recording, cleanupStream, stop],
  )

  const discard = useCallback(() => {
    if (recRef.current && recRef.current.state !== "inactive") {
      recRef.current.onstop = null
      recRef.current.stop()
    }
    cleanupStream()
    if (recording) URL.revokeObjectURL(recording.url)
    setRecording(null)
    setKind(null)
    setState("idle")
    setSeconds(0)
  }, [cleanupStream, recording])

  useEffect(() => () => cleanupStream(), [cleanupStream])

  return { state, kind, seconds, levels, error, recording, stream, supported, start, stop, discard, limit: kind ? LIMITS[kind] : 0 }
}
