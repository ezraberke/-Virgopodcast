"use client";

import Image from "next/image";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { BOOKING_PAGE } from "../lib/booking-links";
import { STUDIO_EMAIL } from "../lib/contact";
import { getStudioReplies, starterQuestions } from "../lib/studio-chat.mjs";
import { availabilityReply, upcomingAvailabilityReply } from "../lib/studio-availability.mjs";
import styles from "./studio-chat.module.css";

const links: Record<string, { href: string; label: string }> = {
  sample: { href: "https://open.spotify.com/episode/4zoX1ptRC91saYvEXVs5KJ", label: "Listen to Burnout Bouts on Spotify" },
  studio: { href: "/#studio", label: "See studio photos" },
  booking: { href: BOOKING_PAGE, label: "See availability" },
  contact: { href: `mailto:${STUDIO_EMAIL}`, label: "Email Ezra" },
  packages: { href: "/#packages", label: "Compare packages" },
};

const studioPhotos = [
  { src: "/assets/ask-virgo-studio-wide.webp", width: 768, height: 576, alt: "Wide view of VIRGO’s recording lounge with two blue armchairs, a gray sofa and a microphone against black curtains." },
  { src: "/assets/ask-virgo-studio-detail.webp", width: 360, height: 480, alt: "Side view of the VIRGO set with a blue chair, microphone, branded monitor and bookshelf." },
];

type Line = { role: "visitor" | "studio"; text: string; action?: string };

export default function StudioChat() {
  const dialog = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [question, setQuestion] = useState("");
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const requestInProgress = useRef(false);
  const [lines, setLines] = useState<Line[]>([]);
  const replyContext = useRef<(ReturnType<typeof getStudioReplies>[number] & { foundOpen?: boolean }) | undefined>(undefined);

  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines, open, checking]);

  function show() {
    dialog.current?.showModal();
    setOpen(true);
  }

  function onClose() {
    setOpen(false);
    launcher.current?.focus();
  }

  async function ask(value: string) {
    const text = value.trim().slice(0, 360);
    if (!text || requestInProgress.current) return;
    setLines((previous) => [...previous.slice(-24), { role: "visitor", text }]);
    setQuestion("");
    input.current?.focus();

    const answers = getStudioReplies(text, replyContext.current);
    const last = answers[0];
    replyContext.current = last;
    const replies: Line[] = [];
    for (const answer of answers) {
      const lookup = "lookup" in answer && answer.lookup;
      if (!lookup) {
        replies.push({ role: "studio", text: answer.text, action: answer.action });
        continue;
      }
      requestInProgress.current = true;
      setChecking(true);
      async function loadMonth(month: string) {
        try {
          // Only the checked month reaches the audience-public, read-only endpoint.
          const r = await fetch(`/api/live-availability?month=${encodeURIComponent(month)}`, {
            cache: "no-store", signal: AbortSignal.timeout(8000),
          });
          if (r.ok) return await r.json() as unknown;
        } catch {
          // Never imply an opening when a calendar read fails.
        }
        return null;
      }
      const result = lookup.kind === "upcoming" && "days" in lookup
        ? await (async () => {
            const days = (lookup.days ?? []) as (string | null)[];
            const months = [...new Set(days.flatMap(day => day ? [day.slice(0,7)] : []))];
            const feeds = Object.fromEntries(await Promise.all(months.map(async month => [month, await loadMonth(month)])));
            return upcomingAvailabilityReply(lookup, feeds);
          })()
        : availabilityReply(lookup, lookup.month ? await loadMonth(lookup.month) : null);
      replyContext.current = { ...answer, foundOpen: "foundOpen" in result && result.foundOpen === true };
      replies.push({ role: "studio", text: result.text + answer.text, action: result.action });
      requestInProgress.current = false;
      setChecking(false);
    }
    setLines((previous) => [...previous, ...replies]);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(question);
  }

  return (
    <>
      <button ref={launcher} className={styles.launcher} type="button" aria-haspopup="dialog" aria-controls="virgo-studio-chat" aria-expanded={open} onClick={show}>
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.7-3.7A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11.5h8"/></svg>
        Ask VIRGO
      </button>
      <dialog ref={dialog} id="virgo-studio-chat" className={styles.panel} aria-labelledby="virgo-chat-title" onClose={onClose}>
        <header className={styles.heading}>
          <div><strong id="virgo-chat-title">Ask VIRGO</strong><p>Studio questions, answered.</p></div>
          <button type="button" aria-label="Close studio chat" onClick={() => dialog.current?.close()}>×</button>
        </header>
        <div ref={log} className={styles.log} role="log" aria-label="Studio chat conversation" aria-live="polite" aria-relevant="additions">
          <div className={styles.reply}>Hi! Ask about recording, editing packages, or booking a session.</div>
          {lines.map((line, index) => {
            const action = line.action && links[line.action];
            return (
              <div key={index + ":" + line.text} className={line.role === "visitor" ? styles.visitor : styles.reply}>
                <span className={styles.sr}>{line.role === "visitor" ? "You: " : "VIRGO: "}</span>
                <div>{line.text}</div>
                {line.action === "studio" && (
                  <div className={styles.photos} aria-label="VIRGO studio photos">
                    {studioPhotos.map(photo => (
                      <a key={photo.src} href={photo.src} target="_blank" rel="noopener noreferrer" aria-label={`Open photo: ${photo.alt}`}>
                        <Image src={photo.src} width={photo.width} height={photo.height} alt={photo.alt} unoptimized />
                      </a>
                    ))}
                  </div>
                )}
                {action && <a className={styles.action} href={action.href}
                  target={line.action === "sample" ? "_blank" : undefined}
                  rel={line.action === "sample" ? "noopener noreferrer" : undefined}
                  onClick={() => action.href.startsWith("/") && dialog.current?.close()}>{action.label} <span aria-hidden="true">↗</span></a>}
              </div>
            );
          })}
          {checking && <p role="status">Checking live availability…</p>}
        </div>
        {lines.length === 0 && <div className={styles.suggestions} aria-label="Suggested questions">
          {starterQuestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => ask(suggestion)}>{suggestion}</button>)}
        </div>}
        <form onSubmit={submit} className={styles.form}>
          <label htmlFor="virgo-studio-question" className={styles.sr}>Ask a studio question</label>
          <input ref={input} id="virgo-studio-question" placeholder="Ask a studio question" value={question} maxLength={360} onChange={(event) => setQuestion(event.target.value)} autoComplete="off" />
          <button type="submit" disabled={checking || !question.trim()}>Send</button>
        </form>
        <p className={styles.note}>Please don’t enter payment details. <a href={`mailto:${STUDIO_EMAIL}`}>Email Ezra</a></p>
      </dialog>
    </>
  );
}
