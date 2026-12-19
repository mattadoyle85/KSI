/**
 * Semantic icon registry — each app icon name maps to a Lucide icon component
 * (lucide.dev), rendered the same on every platform via AppIcon. `filled` fills
 * the shape (active states like a liked heart or saved bookmark).
 */
import {
  BadgeCheck,
  Ban,
  Bell,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Gift,
  Eye,
  FileText,
  Film,
  Flag,
  Globe,
  Grid3x3,
  Heart,
  HeartHandshake,
  Home,
  Image,
  Link,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  Radio,
  Search,
  Send,
  Settings,
  Share2,
  Smile,
  Sparkles,
  Trash2,
  User,
  VolumeX,
  X,
  type LucideIcon,
} from "lucide-react-native";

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
  | "chevronUp"
  | "gift"
  | "document"
  | "smile"
  | "link"
  | "mail"
  | "sparkles"
  | "crown"
  | "block"
  | "trash";

export const LUCIDE: Record<IconName, LucideIcon> = {
  home: Home,
  search: Search,
  create: Plus,
  clips: Film,
  profile: User,
  bell: Bell,
  heart: Heart,
  comment: MessageCircle,
  share: Share2,
  bookmark: Bookmark,
  more: MoreHorizontal,
  give: HeartHandshake,
  close: X,
  back: ChevronLeft,
  eye: Eye,
  verified: BadgeCheck,
  send: Send,
  live: Radio,
  mute: VolumeX,
  check: Check,
  flag: Flag,
  grid: Grid3x3,
  play: Play,
  settings: Settings,
  image: Image,
  camera: Camera,
  globe: Globe,
  chevron: ChevronRight,
  chevronUp: ChevronUp,
  gift: Gift,
  document: FileText,
  smile: Smile,
  link: Link,
  mail: Mail,
  sparkles: Sparkles,
  crown: Crown,
  block: Ban,
  trash: Trash2,
};
