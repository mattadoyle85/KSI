/**
 * The Kingdom Seed Assistant's scripted brain. There is no backend AI yet, so
 * this is a deterministic mock: it matches the user's message to one of a few
 * intents and returns a reply made of typed blocks (streamed text, a short
 * "what I did" plan, a campaign action card, follow-up chips). Swap `reply()`
 * for a real streaming API later — the screen only knows about the block types.
 */

export type Step = { label: string; state: "done" | "active" | "todo" };

export type Block =
  | { type: "text"; text: string }
  | { type: "plan"; title: string; steps: Step[] }
  | { type: "campaign"; id: string; reason: string }
  | { type: "chips"; items: string[] }
  | { type: "run"; title: string; steps: string[]; campaignId: string; amount: number }
  | { type: "partner"; campaignId: string; tiers: number[] }
  | { type: "settings" };

export type Role = "user" | "assistant";
export type Message = { id: string; role: Role; blocks: Block[] };

let seq = 0;
export const uid = (p = "m") => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

export const GREETING: Message = {
  id: uid(),
  role: "assistant",
  blocks: [
    {
      type: "text",
      text: "Hi — I'm the Kingdom Seed assistant. I can help you find a cause to support, explain how giving works, or sit with you in prayer. What's on your heart?",
    },
    {
      type: "chips",
      items: ["Find a campaign to support", "How does giving work?", "Say a prayer with me", "Where do my gifts go?"],
    },
  ],
};

export const STARTERS = GREETING.blocks.find((b) => b.type === "chips")?.type === "chips"
  ? (GREETING.blocks[1] as Extract<Block, { type: "chips" }>).items
  : [];

type Intent = { match: (q: string) => boolean; blocks: (q: string) => Block[] };

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

const INTENTS: Intent[] = [
  {
    // Become a monthly giving partner (recurring): partner tiers + hold-to-give.
    match: (q) => /\bpartner\b|\bmonthly\b|recurring|every month|\bsponsor\b|each month/.test(q),
    blocks: () => [
      {
        type: "text",
        text: "Beautiful — becoming a monthly partner means your gift keeps going, month after month. Pick a level and hold to confirm.",
      },
      { type: "partner", campaignId: "camp-1", tiers: [10, 25, 50, 100] },
    ],
  },
  {
    // Preferences / settings: reminders, receipts, prayer prompts, appearance.
    match: (q) => /\bsettings?\b|preferences?|\breminders?\b|notifications?|\btheme\b|appearance|dark mode|light mode/.test(q),
    blocks: () => [
      { type: "text", text: "Here are your preferences — changes save as you make them." },
      { type: "settings" },
    ],
  },
  {
    // Find / suggest a campaign to give to.
    match: (q) => has(q, "campaign", "support", "give to", "donate", "cause", "find", "suggest", "recommend"),
    blocks: () => [
      {
        type: "plan",
        title: "Finding a good match",
        steps: [
          { label: "Looked through active campaigns", state: "done" },
          { label: "Weighed urgency and how close each is to goal", state: "done" },
          { label: "Matched to causes you follow", state: "done" },
        ],
      },
      {
        type: "text",
        text: "This one stood out — it's urgent, close to its goal, and every gift goes straight to the work on the ground:",
      },
      {
        type: "campaign",
        id: "camp-77",
        reason: "Clean water for 4,000 people in Turkana — close to its goal, with 23 days left.",
      },
      { type: "chips", items: ["Show me another", "Give $25", "Become a monthly partner"] },
    ],
  },
  {
    // Another suggestion.
    match: (q) => has(q, "another", "different", "else", "more option"),
    blocks: () => [
      { type: "text", text: "Of course — here's one closer to home for our base teams:" },
      {
        type: "campaign",
        id: "camp-1",
        reason: "Feeds children, pays teachers, and keeps the wells running at our Uganda base.",
      },
      { type: "chips", items: ["Find a campaign to support", "Where do my gifts go?"] },
    ],
  },
  {
    // How giving / fees work.
    match: (q) => has(q, "how does giving", "how giving", "fee", "cut", "work", "cost", "charge"),
    blocks: () => [
      {
        type: "text",
        text: "Kingdom Seed keeps no share of your gift. The only cost is card processing — Stripe's 2.9% + 30¢ — and it's shown to you before you confirm. Everything else reaches the campaign. You can give once or set up a monthly gift, and you'll get a receipt every time.",
      },
      { type: "chips", items: ["Find a campaign to support", "Become a monthly partner", "Adjust my preferences"] },
    ],
  },
  {
    // Where gifts go / accountability.
    match: (q) => has(q, "where do my gift", "where does", "go to", "accountab", "spent", "track", "report"),
    blocks: () => [
      {
        type: "text",
        text: "Each campaign is run by a verified charity or ministry, and the team behind it oversees every shilling — feeding children, paying teachers, drilling wells. You can open any campaign to see its charity, its goal, how much has been raised, and the story of the work. Gifts move through Stripe straight to the organisation, not through us.",
      },
      { type: "chips", items: ["Find a campaign to support", "How does giving work?"] },
    ],
  },
  {
    // Prayer.
    match: (q) => has(q, "pray", "prayer", "scripture", "verse", "encourage", "struggling", "anxious", "afraid"),
    blocks: () => [
      {
        type: "text",
        text: "Let's pray.\n\nFather, thank You for the one reading this. Where there is worry, give Your peace; where there is weariness, give rest. Make them generous and glad, and let the work of their hands bear fruit that outlasts them. In Jesus' name, amen.\n\n“And my God will meet all your needs according to the riches of his glory in Christ Jesus.” — Philippians 4:19",
      },
      { type: "chips", items: ["Say another prayer", "Find a campaign to support"] },
    ],
  },
  {
    // Give a specific one-time amount: run the gift prep + hold-to-give.
    match: (q) => /\$\s?\d|\bgive\b[^.]*\d/.test(q),
    blocks: (q) => {
      const n = q.match(/\d+/);
      const amount = n ? Math.max(1, Math.min(1000, parseInt(n[0], 10))) : 25;
      return [
        {
          type: "text",
          text: `Let's get that ready. I'll prepare a $${amount} gift to Clean water for Turkana — then you hold the button to confirm. Nothing is sent until you do.`,
        },
        {
          type: "run",
          title: `Preparing your $${amount} gift`,
          steps: [
            "Opened Clean water for Turkana",
            "Confirmed the charity is verified",
            `Set your amount to $${amount}`,
            "Ready — hold to confirm",
          ],
          campaignId: "camp-77",
          amount,
        },
      ];
    },
  },
];

const FALLBACK = (): Block[] => [
  {
    type: "text",
    text: "I'm still learning, so I can help best with giving — finding a campaign, explaining how gifts work and where they go, or praying with you. Which would you like?",
  },
  { type: "chips", items: STARTERS.slice(0, 3) },
];

/** The assistant's reply to a user message. Deterministic; no network. */
export function reply(userText: string): Message {
  const q = userText.trim().toLowerCase();
  const intent = INTENTS.find((i) => i.match(q));
  return { id: uid(), role: "assistant", blocks: intent ? intent.blocks(q) : FALLBACK() };
}
