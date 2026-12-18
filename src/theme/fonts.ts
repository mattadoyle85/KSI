/**
 * Font loading. Mirrors the typography recovered from the KSI bundle:
 *   Figtree (UI), Playfair Display (display/headings — high-contrast serif, the
 *   free stand-in for Retro's Roslindale; includes italic for accent words),
 *   JetBrains Mono (mono),
 *   Material Symbols (icon font).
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
  PlayfairDisplay_400Regular,
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_700Bold_Italic,
} from "@expo-google-fonts/playfair-display";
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
    PlayfairDisplay_400Regular,
    PlayfairDisplay_400Regular_Italic,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_700Bold_Italic,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    MaterialSymbols_400Regular,
  });
  return { loaded, error };
}
