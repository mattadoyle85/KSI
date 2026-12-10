/**
 * Direct messages. With a backend configured, the inbox and threads read from
 * the API and sending posts a real message. Without one (the demo), it reads and
 * mutates the in-memory sample store and simulates a warm reply so the screens
 * are fully usable offline.
 */
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { CONVERSATIONS, type Conversation, type DMMessage } from "./sample";

// Warm, generic replies the "other person" sends back in the demo (no backend).
const REPLIES = ["🙏", "Amen 🙏", "Thank you! 🙌", "Praying with you.", "So good to hear 🙌", "❤️", "Grateful for you.", "Let's catch up soon 🙏"];
const pickReply = () => REPLIES[Math.floor(Math.random() * REPLIES.length)];

/** Conversations for the inbox, most-recent first. */
export function useInbox(): Conversation[] {
  const [items, setItems] = useState<Conversation[]>(() =>
    env.hasBackend ? [] : [...CONVERSATIONS].sort((a, b) => Number(!!b.unread) - Number(!!a.unread))
  );
  useEffect(() => {
    if (!env.hasBackend) return;
    let active = true;
    api
      .get<Conversation[]>("/conversations")
      .then((list) => active && setItems(list))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return items;
}

export function useUnreadDMs(): number {
  // Demo badge only; a backed badge would need its own lightweight count fetch.
  return env.hasBackend ? 0 : CONVERSATIONS.filter((c) => c.unread).length;
}

export function useThread(id: string) {
  const sampleConvo = CONVERSATIONS.find((c) => c.id === id);
  const [convo, setConvo] = useState<Conversation | undefined>(env.hasBackend ? undefined : sampleConvo);
  const [messages, setMessages] = useState<DMMessage[]>(env.hasBackend ? [] : sampleConvo?.messages ?? []);
  // `seen` = they've read your latest message; `typing` = they're composing.
  const [seen, setSeen] = useState(true);
  const [typing, setTyping] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (!env.hasBackend) {
      if (sampleConvo?.unread) sampleConvo.unread = false; // opening clears unread
      return;
    }
    let active = true;
    api
      .get<Conversation>(`/conversations/${id}`)
      .then((c) => {
        if (!active) return;
        setConvo(c);
        setMessages(c.messages ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = (body: string) => {
    const text = body.trim();
    if (!text) return;

    if (env.hasBackend) {
      const temp: DMMessage = { id: `tmp${Date.now()}`, from: "me", text, time: "now" };
      setMessages((ms) => [...ms, temp]);
      api
        .post<DMMessage>(`/conversations/${id}/messages`, { text })
        .then((saved) => setMessages((ms) => ms.map((m) => (m.id === temp.id ? saved : m))))
        .catch(() => setMessages((ms) => ms.filter((m) => m.id !== temp.id)));
      return;
    }

    // Demo: append locally and simulate the other person reading + replying.
    const mine: DMMessage = { id: `me${Date.now()}`, from: "me", text, time: "now" };
    if (sampleConvo) sampleConvo.messages = [...sampleConvo.messages, mine];
    setMessages((ms) => [...ms, mine]);
    setSeen(false);
    timers.current.push(
      setTimeout(() => setSeen(true), 900),
      setTimeout(() => setTyping(true), 1600),
      setTimeout(() => {
        setTyping(false);
        const reply: DMMessage = { id: `them${Date.now()}`, from: "them", text: pickReply(), time: "now" };
        if (sampleConvo) sampleConvo.messages = [...sampleConvo.messages, reply];
        setMessages((ms) => [...ms, reply]);
      }, 3600)
    );
  };

  return { convo, messages, send, seen, typing };
}
