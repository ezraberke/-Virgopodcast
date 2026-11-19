"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { BOOKING_PAGE } from "../lib/booking-links";
import { STUDIO_EMAIL } from "../lib/contact";
import { getStudioReplies, starterQuestions } from "../lib/studio-chat.mjs";
import styles from "./studio-chat.module.css";

const links: Record<string, { href: string; label: string }> = {
  booking: { href: BOOKING_PAGE, label: "See availability" },
  contact: { href: `mailto:${STUDIO_EMAIL}`, label: "Email Ezra" },
  packages: { href: "/#packages", label: "Compare packages" },
};

type Line = { role: "visitor" | "studio"; text: string; action?: string };

export default function StudioChat() {
  const dialog = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [question, setQuestion] = useState("");
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);

  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines, open]);

  function show() {
    dialog.current?.showModal();
    setOpen(true);
  }

  function onClose() {
    setOpen(false);
    launcher.current?.focus();
  }

  function ask(value: string) {
    const text = value.trim().slice(0, 360);
    if (!text) return;
    const replies: Line[] = getStudioReplies(text).map((answer) => ({ role: "studio", ...answer }));
    setLines((previous) => [...previous.slice(-24), { role: "visitor", text }, ...replies]);
    setQuestion("");
    input.current?.focus();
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
          <div className={styles.reply}>Hi! Ask about recording, rates, edits, or booking a session.</div>
          {lines.map((line, index) => {
            const action = line.action && links[line.action];
            return (
              <div key={index + ":" + line.text} className={line.role === "visitor" ? styles.visitor : styles.reply}>
                <span className={styles.sr}>{line.role === "visitor" ? "You: " : "VIRGO: "}</span>
                {line.text}
                {action && <a className={styles.action} href={action.href} onClick={() => action.href.startsWith("/") && dialog.current?.close()}>{action.label} <span aria-hidden="true">↗</span></a>}
              </div>
            );
          })}
        </div>
        {lines.length === 0 && <div className={styles.suggestions} aria-label="Suggested questions">
          {starterQuestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => ask(suggestion)}>{suggestion}</button>)}
        </div>}
        <form onSubmit={submit} className={styles.form}>
          <label htmlFor="virgo-studio-question" className={styles.sr}>Ask a studio question</label>
          <input ref={input} id="virgo-studio-question" placeholder="Ask a studio question" value={question} maxLength={360} onChange={(event) => setQuestion(event.target.value)} autoComplete="off" />
          <button type="submit" disabled={!question.trim()}>Send</button>
        </form>
        <p className={styles.note}>Please don’t enter payment details. <a href={`mailto:${STUDIO_EMAIL}`}>Email Ezra</a></p>
      </dialog>
    </>
  );
}
