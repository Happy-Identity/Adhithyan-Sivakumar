"use client"

import { useEffect, useState } from "react"

type Props = {
  words: string[]
  /** Hide while the input is focused or has a value */
  hidden: boolean
  /** How long each example stays fully visible, ms */
  hold?: number
  /** Delay between letters, ms */
  stagger?: number
  /** Time each letter takes to blur in/out, ms */
  duration?: number
}

/**
 * Placeholder that blurs letter by letter between example values,
 * e.g. "linkedin.com/in/you" → "instagram.com/you" → "@telegram" …
 */
export default function CyclingPlaceholder({ words, hidden, hold = 1800, stagger = 28, duration = 420 }: Props) {
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<"in" | "out">("in")
  const word = words[index % words.length] ?? ""

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    const anim = word.length * stagger + duration
    const t =
      phase === "in"
        ? setTimeout(() => setPhase("out"), anim + hold)
        : setTimeout(() => {
            setIndex((i) => (i + 1) % words.length)
            setPhase("in")
          }, reduce ? 0 : anim)
    return () => clearTimeout(t)
  }, [phase, index, word, hold, stagger, duration, words.length])

  return (
    <div className={`cycling${hidden ? " hidden" : ""}`} aria-hidden="true">
      {Array.from(word).map((ch, i) => (
        <span
          key={`${index}-${phase}-${i}`}
          style={{
            animation: `${phase === "in" ? "cpIn" : "cpOut"} ${duration}ms cubic-bezier(.22,1,.36,1) ${i * stagger}ms both`,
          }}
        >
          {ch}
        </span>
      ))}
    </div>
  )
}
