/**
 * Curated emoji set for the picker — grouped by category, with a keyword index
 * for search. Not the full Unicode set (that's huge); a practical, common
 * selection covering the categories the beui pro picker shows.
 */
export type EmojiCategory = { id: string; label: string; tab: string; emojis: string[] };

export const CATEGORIES: EmojiCategory[] = [
  {
    id: "smileys",
    label: "Smileys & People",
    tab: "😀",
    emojis: [
      "😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙",
      "😋","😛","😜","🤪","😝","🤑","🤗","🤭","🤫","🤔","🤐","🤨","😐️","😑","😶","😏","😒","🙄","😬","🤥",
      "😌","😔","😪","🤤","😴","😷","🤒","🤕","🤢","🤮","🤧","🥵","🥶","🥴","😵","🤯","🤠","🥳","🥸","😎",
      "🤓","🧐","😕","😟","🙁","☹️","😮","😯","😲","😳","🥺","😦","😧","😨","😰","😥","😢","😭","😱","😖",
      "😣","😞","😓","😩","😫","🥱","😤","😡","😠","🤬","😈","👿","💀","💩","🤡","👻","👽","🤖","🎃","😺","😸","😹","😻","😼","😽","🙀","😿","😾",
    ],
  },
  {
    id: "gestures",
    label: "Gestures & Body",
    tab: "👍",
    emojis: [
      "👍","👎","👌","🤌","🤏","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝️","✋","🤚","🖐️","🖖","👋",
      "🤝","🙏","✍️","💅","🤳","💪","🦾","🦵","🦶","👂","🦻","👃","🧠","👀","👁️","👅","👄","🫦","👶","🧒","👦","👧","🧑","👨","👩","🧓","👴","👵",
    ],
  },
  {
    id: "love",
    label: "Love",
    tab: "❤️",
    emojis: ["❤️","🧡","💛","💚","💙","💜","🤎","🖤","🤍","💔","❣️","💕","💞","💓","💗","💖","💘","💝","💟","♥️","💌","💋","👩‍❤️‍👨","💏","💑"],
  },
  {
    id: "animals",
    label: "Animals & Nature",
    tab: "🐻",
    emojis: [
      "🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🐔","🐧","🐦","🐤","🦆",
      "🦅","🦉","🐺","🐗","🐴","🦄","🐝","🐛","🦋","🐌","🐞","🐜","🐢","🐍","🦎","🐙","🦑","🦐","🐠","🐟",
      "🐬","🐳","🐋","🦈","🐊","🐅","🐆","🦓","🦍","🐘","🦏","🐪","🦒","🐄","🐎","🐑","🐐","🦌","🐕","🐈",
      "🕊️","🐇","🐿️","🦔","🌲","🌳","🌴","🌵","🌾","🌿","☘️","🍀","🍁","🍂","🍃","🌺","🌻","🌼","🌷","🌸","💐","🍄","🌰","🌍","🌎","🌏","🌕","🌙","⭐","🌟","✨","⚡","☄️","🔥","🌈","☀️","⛅","☁️","🌧️","⛈️","❄️","💧","🌊",
    ],
  },
  {
    id: "food",
    label: "Food & Drink",
    tab: "🍔",
    emojis: [
      "🍏","🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍈","🍒","🍑","🥭","🍍","🥥","🥝","🍅","🥑","🥦",
      "🥬","🥒","🌶️","🌽","🥕","🧄","🧅","🥔","🍠","🥐","🥯","🍞","🥖","🧀","🥚","🍳","🥞","🧇","🥓","🍗",
      "🍖","🌭","🍔","🍟","🍕","🥪","🌮","🌯","🥙","🍜","🍝","🍲","🍛","🍣","🍱","🥟","🍤","🍙","🍚","🍥",
      "🍢","🍡","🍧","🍨","🍦","🥧","🧁","🍰","🎂","🍮","🍭","🍬","🍫","🍿","🍩","🍪","🥜","🍯","🥛","🍼",
      "☕","🍵","🥤","🧃","🧉","🍶","🍺","🍻","🥂","🍷","🥃","🍸","🍹","🍾",
    ],
  },
  {
    id: "activities",
    label: "Activities",
    tab: "⚽",
    emojis: [
      "⚽","🏀","🏈","⚾","🥎","🎾","🏐","🏉","🥏","🎱","🏓","🏸","🏒","🏑","🥍","🏏","⛳","🏹","🎣","🥊",
      "🥋","🎽","🛹","🛼","⛸️","🥌","🎿","⛷️","🏂","🏋️","🤼","🤸","⛹️","🤺","🤾","🏌️","🏇","🧘","🏄","🏊",
      "🚣","🧗","🚵","🚴","🏆","🥇","🥈","🥉","🏅","🎖️","🎪","🤹","🎭","🎨","🎬","🎤","🎧","🎼","🎹","🥁",
      "🎷","🎺","🎸","🎻","🎲","♟️","🎯","🎳","🎮","🎰","🧩","🎉","🎊","🎈","🎁","🎀","🎗️","🏮","🎎","🧧",
    ],
  },
  {
    id: "travel",
    label: "Travel & Places",
    tab: "🚗",
    emojis: [
      "🚗","🚕","🚙","🚌","🚎","🏎️","🚓","🚑","🚒","🚐","🛻","🚚","🚛","🚜","🛴","🚲","🛵","🏍️","🚨","🚔",
      "✈️","🛫","🛬","🛩️","💺","🚁","🚀","🛸","🛶","⛵","🚤","🛳️","⛴️","🚢","⚓","⛽","🗺️","🗿","🗽","🗼",
      "🏰","🏯","🏟️","🎡","🎢","🎠","⛲","🏖️","🏝️","🏜️","🌋","⛰️","🏔️","🗻","🏕️","⛺","🏠","🏡","🏘️","🏢",
      "🏬","🏣","🏥","🏦","🏨","🏪","🏫","🏩","💒","🏛️","⛪","🕌","🕍","🛕","⛩️","🌃","🌆","🌇","🌉","🌌",
    ],
  },
  {
    id: "objects",
    label: "Objects",
    tab: "💡",
    emojis: [
      "⌚","📱","💻","⌨️","🖥️","🖨️","🖱️","💽","💾","💿","📷","📸","📹","🎥","📞","☎️","📟","📠","📺","📻",
      "🎙️","⏱️","⏰","⌛","⏳","📡","🔋","🔌","💡","🔦","🕯️","🧯","💸","💵","💴","💶","💷","💰","💳","💎",
      "⚖️","🔧","🔨","🛠️","🔩","⚙️","🧱","⛓️","🧲","🔫","💣","🔪","🗡️","⚔️","🛡️","🚬","⚰️","🏺","🔮","📿",
      "💈","⚗️","🔭","🔬","💊","💉","🩸","🧬","🦠","🧪","🌡️","🧹","🧺","🧻","🚽","🚿","🛁","🧼","🔑","🗝️",
      "🚪","🛋️","🛏️","🧸","🖼️","🛍️","🛒","🎈","✉️","📩","📨","📧","📦","🏷️","📮","📜","📄","📊","📈","📉",
      "📅","📆","📋","📁","📂","🗑️","📌","📍","✂️","🖊️","🖋️","✒️","🖌️","🖍️","📝","✏️","🔍","🔎","🔒","🔓",
    ],
  },
  {
    id: "symbols",
    label: "Symbols",
    tab: "💯",
    emojis: [
      "💯","✅","❌","❓","❗","‼️","⁉️","💢","💤","🔔","🔕","📢","📣","💬","💭","🗯️","♻️","⚠️","🚫","✔️",
      "☑️","🔘","🔴","🟠","🟡","🟢","🔵","🟣","⚫","⚪","🟤","🔺","🔻","🔸","🔹","🔶","🔷","➕","➖","✖️",
      "➗","🟰","♾️","💲","💱","™️","©️","®️","〰️","➰","➿","🔚","🔙","🔛","🔝","🔜","✳️","✴️","❇️","©️",
      "♠️","♥️","♦️","♣️","🃏","🀄","🕐","🕑","🕒","🕓","🅰️","🅱️","🆎","🆑","🅾️","🆘","🆔","🅿️","🉑","㊗️",
    ],
  },
];

/** Keyword index for search (common emojis). Only indexed emoji match a query. */
export const KEYWORDS: Record<string, string> = {
  "😀": "happy smile grin", "😃": "happy smile", "😄": "happy laugh", "😁": "grin beam", "😆": "laugh",
  "🤣": "rofl laughing rolling", "😂": "joy tears laugh cry", "🙂": "slight smile", "😉": "wink",
  "😊": "blush smile happy", "😇": "angel innocent halo", "🥰": "love hearts adore", "😍": "heart eyes love",
  "🤩": "star struck wow", "😘": "kiss blow", "😋": "yum tasty tongue", "😜": "wink tongue silly",
  "🤪": "zany crazy silly", "🤔": "thinking hmm", "🤨": "raised eyebrow suspicious", "😐️": "neutral meh",
  "🙄": "eye roll annoyed", "😏": "smirk", "😴": "sleep tired zzz", "😷": "mask sick", "🤒": "sick ill fever",
  "🥳": "party celebrate hooray", "😎": "cool sunglasses", "🤓": "nerd geek", "😭": "cry sob sad tears",
  "😢": "cry sad tear", "😡": "angry mad rage", "😠": "angry mad", "🤬": "swear cursing angry",
  "😱": "scream shock fear", "😳": "flushed embarrassed", "🥺": "pleading puppy eyes beg", "😬": "grimace awkward",
  "💀": "skull dead", "💩": "poop", "🤡": "clown", "👻": "ghost boo", "👽": "alien", "🤖": "robot",
  "👍": "thumbs up like yes good approve", "👎": "thumbs down dislike no bad", "👌": "ok perfect",
  "✌️": "peace victory", "🤞": "fingers crossed luck hope", "🤟": "love you", "🤘": "rock horns",
  "🙏": "pray thanks please hope hands", "👏": "clap applause", "🙌": "raise hands praise celebrate",
  "💪": "muscle strong flex", "👀": "eyes look", "🫶": "heart hands love",
  "❤️": "red heart love", "🧡": "orange heart", "💛": "yellow heart", "💚": "green heart", "💙": "blue heart",
  "💜": "purple heart", "🖤": "black heart", "🤍": "white heart", "💔": "broken heart", "💕": "two hearts love",
  "💖": "sparkle heart love", "💗": "growing heart", "💘": "heart arrow cupid", "💯": "hundred perfect score",
  "🔥": "fire lit hot flame", "⭐": "star", "🌟": "glowing star", "✨": "sparkles shiny", "⚡": "lightning zap",
  "🎉": "party tada celebrate congrats", "🎊": "confetti celebrate", "🎈": "balloon party", "🎁": "gift present",
  "✅": "check done yes correct", "❌": "cross no wrong", "❓": "question", "❗": "exclamation",
  "🙂‍↕️": "yes nod", "🐶": "dog puppy", "🐱": "cat kitten", "🦁": "lion", "🐻": "bear", "🐼": "panda",
  "🦄": "unicorn", "🐝": "bee", "🦋": "butterfly", "🌹": "rose flower", "🌸": "blossom flower",
  "🍕": "pizza food", "🍔": "burger food", "🍟": "fries food", "🌮": "taco food", "🍣": "sushi food",
  "☕": "coffee tea drink", "🍺": "beer drink", "🍷": "wine drink", "🎂": "cake birthday", "🍰": "cake dessert",
  "⚽": "soccer football ball", "🏀": "basketball ball", "🏈": "football ball", "🎮": "game controller gaming",
  "🎵": "music note", "🎸": "guitar music", "🚗": "car drive", "✈️": "plane flight travel", "🚀": "rocket launch",
  "🏠": "home house", "💻": "laptop computer", "📱": "phone mobile", "💡": "idea light bulb", "💰": "money bag cash",
  "📷": "camera photo", "🔔": "bell notification", "⏰": "alarm clock time",
};
