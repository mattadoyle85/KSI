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
  Lock,
  LogOut,
  Download,
  Info,
  Menu,
  ShieldCheck,
  Droplet,
  GraduationCap,
  Stethoscope,
  Utensils,
  BookOpen,
  Church,
  MapPin,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Repeat2,
  Search,
  Send,
  Settings,
  Share2,
  Smile,
  Sparkles,
  Trash2,
  User,
  UserSquare,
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
  | "pause"
  | "refresh"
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
  | "trash"
  | "menu"
  | "shield"
  | "lock"
  | "logout"
  | "download"
  | "info"
  | "droplet"
  | "graduation"
  | "medical"
  | "food"
  | "book"
  | "church"
  | "pin"
  | "repeat"
  | "usertag";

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
  pause: Pause,
  refresh: RefreshCw,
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
  menu: Menu,
  shield: ShieldCheck,
  lock: Lock,
  logout: LogOut,
  download: Download,
  info: Info,
  droplet: Droplet,
  graduation: GraduationCap,
  medical: Stethoscope,
  food: Utensils,
  book: BookOpen,
  church: Church,
  pin: MapPin,
  repeat: Repeat2,
  usertag: UserSquare,
};
