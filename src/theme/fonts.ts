/**
 * Font loading. UI stays on Figtree (sans); display/headings now use the real
 * **Roslindale** kit (Deep Type) — the face Retro uses — loaded locally from
 * assets/fonts, with correct optical sizes per role:
 *   Display Narrow (headlines) · Deck Narrow (subheads/intro) · Text (body serif).
 * NOTE: these are Deep Type *trial* ("Testing") cuts — fine for preview, but a
 * Deep Type web licence is required before shipping to production.
 *   Figtree (UI), JetBrains Mono (mono), Material Symbols (icon font).
 *
 * Call useAppFonts() in the root layout and hold the splash screen until ready.
 */
import {
  useFonts,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
} from "@expo-google-fonts/figtree";
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
} from "@expo-google-fonts/jetbrains-mono";
import { MaterialSymbols_400Regular } from "@expo-google-fonts/material-symbols";

export function useAppFonts() {
  const [loaded, error] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
    // Roslindale (Deep Type) — local trial cuts, mapped in tailwind.config.js.
    Roslindale_DisplaySemiBold: require("../../assets/fonts/Roslindale-DisplayNarrowSemiBold.ttf"),
    Roslindale_DisplayBold: require("../../assets/fonts/Roslindale-DisplayNarrowBold.ttf"),
    Roslindale_DisplayBlack: require("../../assets/fonts/Roslindale-DisplayNarrowBlack.ttf"),
    Roslindale_DeckMedium: require("../../assets/fonts/Roslindale-DeckNarrowMedium.ttf"),
    Roslindale_DeckMediumItalic: require("../../assets/fonts/Roslindale-DeckNarrowMediumItalic.ttf"),
    Roslindale_TextRegular: require("../../assets/fonts/Roslindale-TextRegular.ttf"),
    Roslindale_TextItalic: require("../../assets/fonts/Roslindale-TextItalic.ttf"),
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    MaterialSymbols_400Regular,
  });
  return { loaded, error };
}
