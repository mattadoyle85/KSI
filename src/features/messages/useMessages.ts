/**
 * Direct messages. No backend yet, so this reads and mutates the in-memory
 * sample store (src/features/messages/sample.ts): the inbox lists conversations
 * with their latest message, and a thread appends what you send so the inbox
 * reflects it when you go back. Swap the store for an API later.
 */
import { useEffect, useRef, useState } from "react";
import { CONVERSATIONS, type Conversation, type DMMessage } from "./sample";

// Warm, generic replies the "other person" sends back in the demo (no backend).
const REPLIES = ["🙏", "Amen 🙏", "Thank you! 🙌", "Praying with you.", "So good to hear 🙌", "❤️", "Grateful for you.", "Let's catch up soon 🙏"];
const pickReply = () => REPLIES[Math.floor(Math.random() * REPLIES.length)];

/** Conversations for the inbox, most-recent first. */
export function useInbox(): Conversation[] {
  // Latest first; unread floats up a touch. Read live each mount so sends show.
  return [...CONVERSATIONS].sort((a, b) => Number(!!b.unread) - Number(!!a.unread));
}

export function useUnreadDMs(): number {
  return CONVERSATIONS.filter((c) => c.unread).length;
}

export function useThread(id: string) {
  const convo = CONVERSATIONS.find((c) => c.id === id);
  const [messages, setMessages] = useState<DMMessage[]>(convo?.messages ?? []);
  // `seen` = they've read your latest message; `typing` = they're composing.
  const [seen, setSeen] = useState(true);
  const [typing, setTyping] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Opening a thread clears its unread flag.
  if (convo?.unread) convo.unread = false;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const push = (m: DMMessage) => {
    if (!convo) return;
    convo.messages = [...convo.messages, m];
    setMessages(convo.messages);
  };

  const send = (body: string) => {
    const text = body.trim();
    if (!text || !convo) return;
    push({ id: `me${Date.now()}`, from: "me", text, time: "now" });
    // Simulate the other person reading, then typing a short reply back.
    setSeen(false);
    timers.current.push(
      setTimeout(() => setSeen(true), 900),
      setTimeout(() => setTyping(true), 1600),
      setTimeout(() => {
        setTyping(false);
        push({ id: `them${Date.now()}`, from: "them", text: pickReply(), time: "now" });
      }, 3600),
    );
  };

  return { convo, messages, send, seen, typing };
}
