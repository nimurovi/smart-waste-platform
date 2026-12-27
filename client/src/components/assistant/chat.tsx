"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  ArrowUpRight,
  Boxes,
  CalendarPlus,
  Leaf,
  MessageCirclePlus,
  Recycle,
  RefreshCw,
  Sprout,
  Tags,
  AlertCircle,
} from "lucide-react";
import { accessToken, AccessError, privateEnvelope } from "@/lib/access";
import { price } from "../catalog/types";

const links = {
  categories: ["/waste-categories", "Waste categories"],
  pickup: ["/dashboard/request-pickup", "Request pickup"],
  requests: ["/dashboard/requests", "My requests"],
  payments: ["/dashboard/payments", "Payments"],
  overview: ["/dashboard", "My overview"],
} as const;
type Reply = {
  answer: string;
  destination?: keyof typeof links;
  materials?: { name: string; priceMinor: number | null; examples: string[] }[];
};
type Exchange = { question: string; reply: Reply };
const prompts = [
  { Icon: Boxes, label: "Find a category", question: "Which category fits a cardboard box?" },
  {
    Icon: Tags,
    label: "Check current rates",
    question: "Which materials do you accept and what are the current rates?",
  },
  {
    Icon: Recycle,
    label: "Prepare for recycling",
    question: "How should I prepare glass jars for recycling?",
  },
  { Icon: CalendarPlus, label: "How to book a pickup", question: "How do I request a pickup?" },
];

function issue(error: unknown) {
  const status = error instanceof AccessError ? error.status : 0;
  switch (status) {
    case 400:
      return "Try a shorter question without extra details.";
    case 401:
      return "Your session ended. Sign in again to continue.";
    case 403:
      return "Sign in with a Customer account to use EcoBot.";
    case 429:
      return "Please wait a minute before trying again.";
    case 503:
      return "EcoBot is unavailable. Ask the administrator to check the Gemini setup.";
    case 504:
      return "EcoBot took too long to reply. Try again in a moment.";
    case 502:
      return "EcoBot couldn’t return a usable reply. Try again or rephrase your question.";
    default:
      return "Couldn’t reach EcoBot. Check your connection and try again.";
  }
}

function ResponseBody({ reply }: { reply: Reply }) {
  const link = reply.destination && links[reply.destination];
  return (
    <div className="eco-reply">
      <span className="eco-sign">
        <Leaf size={16} /> EcoBot
      </span>
      <p>{reply.answer}</p>
      {reply.materials?.map((row, i) => (
        <div className="eco-item" key={i}>
          <strong>{row.name}</strong>
          <b>{row.priceMinor === null ? "Check rate" : price(row.priceMinor) + " / kg"}</b>
          {row.examples.length > 0 && <small>{row.examples.join(" · ")}</small>}
        </div>
      ))}
      {link && (
        <Link href={link[0]}>
          {link[1]} <ArrowUpRight size={16} />
        </Link>
      )}
    </div>
  );
}

function Welcome({ start }: { start: (text: string) => void }) {
  return (
    <div className="eco-welcome">
      <svg aria-hidden="true" viewBox="0 0 184 94" width="184" height="94" fill="none">
        <path d="M25 79a67 67 0 0 1 134 0" fill="#e8f4e6" />
        <circle cx="127" cy="32" r="12" fill="#f4d679" />
        <path d="M7 81q38-45 89-7 37-37 81 7" fill="#a8d79a" />
        <path d="M30 81q75-46 135 0" fill="#4a9c75" />
        <path d="M90 67Q46 67 46 28q41 0 44 39" fill="#117352" />
        <path d="M90 56q0-43 37-48 3 45-37 48" fill="#79b755" />
        <path
          d="M90 81Q88 51 111 27M90 71Q77 53 62 44M8 82h168"
          stroke="#104d3a"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="m24 35 2 6 6 2-6 2-2 6-2-6-6-2 6-2zm137 7 2 5 5 2-5 2-2 5-2-5-5-2 5-2z"
          fill="#378663"
        />
      </svg>
      <h2>What are you sorting today?</h2>
      <p>Describe an item or ask about recycling and pickups.</p>
      <div className="eco-prompts">
        {prompts.map(({ Icon, label, question }) => (
          <button key={label} type="button" onClick={() => start(question)}>
            <Icon aria-hidden size={21} />
            <span>{label}</span>
            <ArrowUpRight aria-hidden size={16} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function EcoChat() {
  const [turns, setTurns] = useState<Exchange[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const lock = useRef(false);
  useEffect(() => {
    const area = log.current;
    if (!area) return;
    const last = area.lastElementChild;
    if (last instanceof HTMLElement)
      area.scrollTop = Math.min(area.scrollHeight - area.clientHeight, last.offsetTop - 10);
  }, [turns, error, pending]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || lock.current) return;
    lock.current = true;
    setError("");
    setFailed("");
    setPending(question);
    setDraft("");
    try {
      const history = turns.slice(-4).map(({ question, reply }) => ({
        question,
        answer: [reply.answer, ...(reply.materials ?? []).map((item) => item.name)]
          .join("\n")
          .slice(0, 1200),
      }));
      const { data } = await privateEnvelope<Reply>(
        "/assistant/chat",
        await accessToken(),
        { question, history },
        "POST",
      );
      if (!data?.answer?.trim()) throw new AccessError(502);
      setTurns((old) => [...old, { question, reply: data }]);
    } catch (e) {
      setError(issue(e));
      setFailed(question);
      setDraft(question);
    } finally {
      lock.current = false;
      setPending("");
    }
  }
  const empty = !turns.length && !pending && !error;
  return (
    <section className="eco" aria-label="EcoBot waste assistant">
      <div className="eco-head">
        <span>
          <Sprout size={19} aria-hidden /> Waste assistant
        </span>
        {!empty && (
          <button
            type="button"
            disabled={!!pending}
            onClick={() => {
              setTurns([]);
              setError("");
              setDraft("");
              setFailed("");
              box.current?.focus();
            }}
          >
            <MessageCirclePlus size={16} />
            New chat
          </button>
        )}
      </div>
      {empty ? (
        <Welcome start={send} />
      ) : (
        <div
          ref={log}
          role="log"
          aria-label="Messages"
          aria-live="polite"
          className="eco-log"
          tabIndex={0}
        >
          {turns.map(({ question, reply }, i) => (
            <div key={i} className="eco-turn">
              <p className="eco-question">{question}</p>
              <ResponseBody reply={reply} />
            </div>
          ))}
          {pending && (
            <div className="eco-turn">
              <p className="eco-question">{pending}</p>
              <p className="eco-wait" role="status">
                <span className="loading loading-dots loading-sm" />
                EcoBot is thinking…
              </p>
            </div>
          )}
          {error && (
            <div className="eco-turn">
              <p className="eco-question">{failed}</p>
              <div className="eco-error" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
                {draft === failed && (
                  <button onClick={() => send(failed)} type="button">
                    <RefreshCw size={14} />
                    Retry
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <div className="eco-bottom">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft);
          }}
        >
          <textarea
            ref={box}
            rows={2}
            maxLength={800}
            disabled={!!pending}
            value={draft}
            aria-label="Message EcoBot"
            placeholder="Ask about waste or recycling…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(draft);
              }
            }}
          />
          <div>
            {draft.length > 600 && <small>{draft.length}/800</small>}
            <button type="submit" aria-label="Send message" disabled={!!pending || !draft.trim()}>
              <ArrowUp size={22} />
            </button>
          </div>
        </form>
        <p>
          Questions and recent chat may go to Google Gemini. Leave out personal and payment details.
        </p>
      </div>
    </section>
  );
}
