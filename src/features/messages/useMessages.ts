/**
 * Direct messages. With a backend configured, the inbox and threads read from
 * the API and sending posts a real message. Without one (the demo), it reads and
 * mutates the in-memory sample store and simulates a warm reply so the screens
 * are fully usable offline.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { subscribe, signal } from "@/lib/realtime";
import { useAuth } from "@/lib/auth";
import { CONVERSATIONS, type Conversation, type DMMessage } from "./sample";
import type { Author } from "@/features/feed/types";

// Warm, generic replies the "other person" sends back in the demo (no backend).
const REPLIES = ["🙏", "Amen 🙏", "Thank you! 🙌", "Praying with you.", "So good to hear 🙌", "❤️", "Grateful for you.", "Let's catch up soon 🙏"];
const pickReply = () => REPLIES[Math.floor(Math.random() * REPLIES.length)];

/** Conversations for the inbox, most-recent first. */
export function useInbox(): Conversation[] {
  const { user } = useAuth();
  const [items, setItems] = useState<Conversation[]>(() =>
    env.hasBackend ? [] : [...CONVERSATIONS].sort((a, b) => Number(!!b.unread) - Number(!!a.unread))
  );
  useEffect(() => {
    if (!env.hasBackend) return;
    let active = true;
    const load = () =>
      api
        .get<Conversation[]>("/conversations")
        .then((list) => active && setItems(list))
        .catch(() => {});
    load();
    // Live-refresh the inbox when any of the user's conversations gets a message.
    let unsubscribe = () => {};
    if (env.apiConfigured && user?.id) {
      unsubscribe = subscribe(`user:${user.id}`, (frame) => {
        if (frame.type === "inbox") load();
      });
    }
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.id]);
  return items;
}

export function useUnreadDMs(): number {
  // Demo badge only; a backed badge would need its own lightweight count fetch.
  return env.hasBackend ? 0 : CONVERSATIONS.filter((c) => c.unread).length;
}

/** People matching `query` (name or handle), for starting a new conversation.
 *  Backed by the API when configured; empty in the demo (new.tsx uses sample
 *  people there instead). Debounced so typing doesn't spam the backend. */
export function useUserSearch(query: string): Author[] {
  const [results, setResults] = useState<Author[]>([]);
  useEffect(() => {
    const q = query.trim();
    if (!env.hasBackend || !q) {
      setResults([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      api
        .get<Author[]>(`/users/search?q=${encodeURIComponent(q)}`)
        .then((list) => active && setResults(list))
        .catch(() => active && setResults([]));
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [query]);
  return results;
}

/** Find-or-create a 1:1 conversation with `userId`; resolves to its id. */
export async function startConversation(userId: string): Promise<string> {
  const { id } = await api.post<{ id: string }>("/conversations", { userId });
  return id;
}

export function useThread(id: string) {
  const { user } = useAuth();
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

    // Receive the other participant's messages + typing live. My own messages
    // arrive via the POST response (optimistic → saved), so skip my own echoes.
    let unsubscribe = () => {};
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    if (env.apiConfigured) {
      const myId = user?.id;
      unsubscribe = subscribe(`conversation:${id}`, (frame) => {
        if (frame.type === "dm" && frame.message) {
          const m = frame.message as { id: string; senderId: string; text: string; time: string };
          if (myId && m.senderId === myId) return;
          setTyping(false); // their message landed → stop the typing bubble
          setMessages((ms) =>
            ms.some((x) => x.id === m.id) ? ms : [...ms, { id: m.id, from: "them", text: m.text, time: m.time }]
          );
        } else if (frame.type === "typing") {
          const uid = frame.userId as string | undefined;
          if (uid && uid !== myId) {
            setTyping(true);
            if (typingTimer) clearTimeout(typingTimer);
            typingTimer = setTimeout(() => setTyping(false), 4000);
          }
        }
      });
    }
    return () => {
      active = false;
      if (typingTimer) clearTimeout(typingTimer);
      unsubscribe();
    };
  }, [id, user?.id]);

  // Reflect the other participant's online status in the header.
  useEffect(() => {
    const otherId = convo?.user?.id;
    if (!env.apiConfigured || !otherId) return;
    return subscribe(`presence:${otherId}`, (frame) => {
      if (frame.type === "presence") setConvo((c) => (c ? { ...c, online: !!frame.online } : c));
    });
  }, [convo?.user?.id]);

  // Throttled "I'm typing" ping, called as the composer text changes.
  const lastTypingAt = useRef(0);
  const notifyTyping = useCallback(() => {
    if (!env.apiConfigured) return;
    const now = Date.now();
    if (now - lastTypingAt.current > 2500) {
      lastTypingAt.current = now;
      signal(`conversation:${id}`, "typing");
    }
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

  return { convo, messages, send, seen, typing, notifyTyping };
}
