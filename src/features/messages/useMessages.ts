/**
 * Direct messages. No backend yet, so this reads and mutates the in-memory
 * sample store (src/features/messages/sample.ts): the inbox lists conversations
 * with their latest message, and a thread appends what you send so the inbox
 * reflects it when you go back. Swap the store for an API later.
 */
import { useState } from "react";
import { CONVERSATIONS, type Conversation, type DMMessage } from "./sample";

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

  // Opening a thread clears its unread flag.
  if (convo?.unread) convo.unread = false;

  const send = (body: string) => {
    const text = body.trim();
    if (!text || !convo) return;
    const m: DMMessage = { id: `me${Date.now()}`, from: "me", text, time: "now" };
    convo.messages = [...convo.messages, m];
    setMessages(convo.messages);
  };

  return { convo, messages, send };
}
