/**
 * Semantic icon registry. Each app icon maps to an Apple SF Symbol (used on iOS
 * via AppIcon.ios.tsx) and a cross-platform fallback from @expo/vector-icons
 * (used on web/Android via AppIcon.tsx), so the app reads as "Apple icons"
 * on device and still renders everywhere else.
 */
export type IconName =
  | "home"
  | "search"
  | "create"
  | "clips"
  | "profile"
  | "bell"
  | "heart"
  | "comment"
  | "share"
  | "bookmark"
  | "more"
  | "give"
  | "close"
  | "back"
  | "eye"
  | "verified"
  | "send"
  | "live"
  | "mute"
  | "check"
  | "flag"
  | "grid"
  | "play"
  | "settings"
  | "image"
  | "camera"
  | "globe"
  | "chevron"
  | "document";

export type VectorLib = "ion" | "mci";

export type IconEntry = {
  sf: string;
  sfFill?: string;
  lib: VectorLib;
  v: string; // outline fallback
  vFill?: string; // filled fallback
};

export const ICONS: Record<IconName, IconEntry> = {
  home: { sf: "house", sfFill: "house.fill", lib: "ion", v: "home-outline", vFill: "home" },
  search: { sf: "magnifyingglass", lib: "ion", v: "search-outline", vFill: "search" },
  create: { sf: "plus", lib: "ion", v: "add", vFill: "add" },
  clips: { sf: "film", sfFill: "film.fill", lib: "ion", v: "film-outline", vFill: "film" },
  profile: { sf: "person", sfFill: "person.fill", lib: "ion", v: "person-outline", vFill: "person" },
  bell: { sf: "bell", sfFill: "bell.fill", lib: "ion", v: "notifications-outline", vFill: "notifications" },
  heart: { sf: "heart", sfFill: "heart.fill", lib: "ion", v: "heart-outline", vFill: "heart" },
  comment: { sf: "bubble.right", sfFill: "bubble.right.fill", lib: "ion", v: "chatbubble-outline", vFill: "chatbubble" },
  share: { sf: "square.and.arrow.up", lib: "ion", v: "share-social-outline", vFill: "share-social" },
  bookmark: { sf: "bookmark", sfFill: "bookmark.fill", lib: "ion", v: "bookmark-outline", vFill: "bookmark" },
  more: { sf: "ellipsis", lib: "ion", v: "ellipsis-horizontal", vFill: "ellipsis-horizontal" },
  give: { sf: "hand.raised.fill", lib: "mci", v: "hand-heart-outline", vFill: "hand-heart" },
  close: { sf: "xmark", lib: "ion", v: "close", vFill: "close" },
  back: { sf: "chevron.left", lib: "ion", v: "chevron-back", vFill: "chevron-back" },
  eye: { sf: "eye.fill", lib: "ion", v: "eye", vFill: "eye" },
  verified: { sf: "checkmark.seal.fill", lib: "ion", v: "checkmark-circle", vFill: "checkmark-circle" },
  send: { sf: "arrow.up.circle.fill", lib: "ion", v: "arrow-up-circle", vFill: "arrow-up-circle" },
  live: { sf: "dot.radiowaves.left.and.right", lib: "ion", v: "radio-outline", vFill: "radio" },
  mute: { sf: "speaker.slash.fill", lib: "ion", v: "volume-mute", vFill: "volume-mute" },
  check: { sf: "checkmark", lib: "ion", v: "checkmark", vFill: "checkmark" },
  flag: { sf: "flag", sfFill: "flag.fill", lib: "ion", v: "flag-outline", vFill: "flag" },
  grid: { sf: "square.grid.3x3", sfFill: "square.grid.3x3.fill", lib: "ion", v: "grid-outline", vFill: "grid" },
  play: { sf: "play.fill", lib: "ion", v: "play", vFill: "play" },
  settings: { sf: "gearshape", sfFill: "gearshape.fill", lib: "ion", v: "settings-outline", vFill: "settings" },
  image: { sf: "photo", sfFill: "photo.fill", lib: "ion", v: "image-outline", vFill: "image" },
  camera: { sf: "camera", sfFill: "camera.fill", lib: "ion", v: "camera-outline", vFill: "camera" },
  globe: { sf: "globe", lib: "ion", v: "globe-outline", vFill: "globe" },
  chevron: { sf: "chevron.right", lib: "ion", v: "chevron-forward", vFill: "chevron-forward" },
  document: { sf: "doc.text", sfFill: "doc.text.fill", lib: "ion", v: "document-text-outline", vFill: "document-text" },
};
