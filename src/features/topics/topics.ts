/**
 * The topic taxonomy for "Your topics" (Settings → Your topics). Each topic has
 * a stable id (persisted to the user's `interests` array on the backend), a
 * label and an on-brand icon. The Home "Topics" feed follows the chosen ids:
 * see the /feed/topics endpoint, which returns posts from authors who share at
 * least one of these interests with the viewer.
 */
import type { IconName } from "@/components/icons";

export type Topic = { id: string; label: string; icon: IconName };

export const TOPICS: Topic[] = [
  { id: "missions", label: "Missions", icon: "globe" },
  { id: "disaster-relief", label: "Disaster Relief", icon: "shield" },
  { id: "children", label: "Children", icon: "smile" },
  { id: "clean-water", label: "Clean Water", icon: "droplet" },
  { id: "education", label: "Education", icon: "graduation" },
  { id: "medical-care", label: "Medical Care", icon: "medical" },
  { id: "food-hunger", label: "Food & Hunger", icon: "food" },
  { id: "bible-scripture", label: "Bible & Scripture", icon: "book" },
  { id: "church-planting", label: "Church Planting", icon: "church" },
  { id: "training-skills", label: "Training & Skills", icon: "sparkles" },
  { id: "africa", label: "Africa", icon: "globe" },
  { id: "south-asia", label: "South Asia", icon: "pin" },
  { id: "latin-america", label: "Latin America", icon: "pin" },
];

/** Minimum topics the user must pick before the Save button enables. */
export const MIN_TOPICS = 3;

export const topicLabel = (id: string): string =>
  TOPICS.find((t) => t.id === id)?.label ?? id;
