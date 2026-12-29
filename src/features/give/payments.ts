/**
 * Donation payment confirmation — web implementation (Stripe.js / Elements).
 *
 * The native build (`payments.native.ts`) presents `@stripe/stripe-react-native`'s
 * prebuilt PaymentSheet. There is no web build of that native module, so on web
 * we collect the card with Stripe.js + the Payment Element instead.
 *
 * Design goals, so the give flow (`app/give/[campaign].tsx`) and the settings
 * screen stay unchanged and native behaviour is untouched:
 *  - Same signatures / return type as the native file (`ConfirmResult`).
 *  - Self-presenting: like the native sheet, these functions imperatively mount
 *    their own on-brand modal, so no caller has to render a React form. Card
 *    fields live inside Stripe's hosted iframes (we never see the PAN — PCI-safe);
 *    our code only ever holds a client secret and the confirm result.
 *  - Fail closed: if no publishable key is configured (e.g. the public demo
 *    build) we resolve "failed" rather than crash, exactly as before.
 *
 * Stripe is loaded lazily from EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY. A publishable
 * key (pk_test_… / pk_live_…) is not a secret — it is safe in the web bundle.
 */
import { loadStripe } from "@stripe/stripe-js";
import type { Stripe, Appearance, StripePaymentElement } from "@stripe/stripe-js";
import { env } from "@/lib/env";
import { colors } from "@/theme/colors";

// Brand values pulled from the shared palette (theme/colors.ts) so the sheet
// tracks the design tokens rather than drifting hexes. The modal is always dark
// (like the native PaymentSheet), so these map onto the "warm" dark ground.
const C = {
  gold: colors.gold.DEFAULT, // CTA
  surface: colors.warm.surface, // Element background
  bg: colors.warm.bg, // sheet ground
  cream: colors.warm.cream, // primary ink
  muted: colors.warm.muted, // secondary ink
  line: colors.warm.line, // hairline border
  ink: colors.warm.ink, // ink on the gold CTA
  danger: colors.danger, // error text / Element danger
} as const;

export type ConfirmResult = "succeeded" | "canceled" | "failed";

/** Customer context (unused on web today — saved cards are native-only — but kept
 * for signature parity with the native impl so callers pass the same shape). */
export type PaymentCustomer = { customerId?: string; customerEphemeralKeySecret?: string };

let stripePromise: Promise<Stripe | null> | null = null;
function getStripe(): Promise<Stripe | null> {
  if (!env.stripePublishableKey) return Promise.resolve(null);
  if (!stripePromise) {
    stripePromise = loadStripe(env.stripePublishableKey).catch(() => null);
  }
  return stripePromise;
}

// On-brand theming for the hosted Element iframes (KSI dark palette; gold CTA).
const appearance: Appearance = {
  theme: "night",
  variables: {
    colorPrimary: C.gold,
    colorBackground: C.surface,
    colorText: C.cream,
    colorTextSecondary: C.muted,
    colorDanger: C.danger,
    fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    borderRadius: "12px",
    spacingUnit: "4px",
  },
};

type SheetOptions = {
  clientSecret: string;
  kind: "payment" | "setup";
  title: string;
  submitLabel: string;
};

/**
 * Mount a modal, collect a card in Stripe's Payment Element, and confirm the
 * given intent. Resolves:
 *  - "succeeded"  the intent confirmed (or is processing / captured server-side)
 *  - "canceled"   the donor dismissed the sheet (backdrop, ✕, Cancel, or Esc)
 *  - "failed"     Stripe could not be set up at all (no key, load/mount error)
 * Card declines and incomplete-form errors are shown inline and the sheet stays
 * open for a retry — the donor is never kicked back to the give screen for a
 * recoverable error, matching the native PaymentSheet's behaviour.
 */
async function presentSheet(opts: SheetOptions): Promise<ConfirmResult> {
  // Guard against any non-browser context (SSR/export prerender): fail closed.
  if (typeof document === "undefined" || typeof window === "undefined") return "failed";

  const stripe = await getStripe();
  if (!stripe) return "failed"; // no publishable key → fail closed (demo build)

  return new Promise<ConfirmResult>((resolve) => {
    let settled = false;
    // True while a confirm is in flight. The native PaymentSheet can't be
    // dismissed mid-charge; we match that so a donor can't Esc/backdrop out
    // while the charge may still be completing (which would resolve "canceled"
    // and risk a charge with no confirmation / a duplicate retry).
    let busy = false;

    // ---- DOM: backdrop + sheet -------------------------------------------
    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483000",
      display: "flex",
      alignItems: "flex-end",
      justifyContent: "center",
      background: "rgba(0,0,0,0.6)",
      backdropFilter: "blur(4px)",
      WebkitBackdropFilter: "blur(4px)",
      padding: "0",
    });

    const sheet = document.createElement("div");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", opts.title);
    Object.assign(sheet.style, {
      width: "100%",
      maxWidth: "480px",
      maxHeight: "92vh",
      overflowY: "auto",
      boxSizing: "border-box",
      background: C.bg,
      border: "1px solid #2A2730",
      borderBottom: "none",
      borderTopLeftRadius: "22px",
      borderTopRightRadius: "22px",
      padding: "18px 18px calc(18px + env(safe-area-inset-bottom))",
      color: C.cream,
      boxShadow: "0 -8px 40px rgba(0,0,0,0.5)",
      fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    });
    // Wider viewports: float it as a centered card rather than a bottom sheet.
    if (window.matchMedia && window.matchMedia("(min-width: 520px)").matches) {
      overlay.style.alignItems = "center";
      sheet.style.borderBottom = "1px solid #2A2730";
      sheet.style.borderRadius = "22px";
    }

    // Header row (title + close)
    const header = document.createElement("div");
    Object.assign(header.style, {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: "14px",
    });
    const titleEl = document.createElement("div");
    titleEl.textContent = opts.title;
    Object.assign(titleEl.style, { fontSize: "18px", fontWeight: "700" });
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "✕";
    Object.assign(closeBtn.style, {
      appearance: "none",
      border: "none",
      background: "rgba(255,255,255,0.08)",
      color: C.cream,
      width: "32px",
      height: "32px",
      borderRadius: "999px",
      fontSize: "15px",
      cursor: "pointer",
      lineHeight: "32px",
      padding: "0",
    });
    header.append(titleEl, closeBtn);

    // Payment Element mount point
    const elementHost = document.createElement("div");
    elementHost.style.minHeight = "40px";

    // Loading placeholder shown until the Element is ready
    const loading = document.createElement("div");
    loading.textContent = "Loading secure card form…";
    Object.assign(loading.style, { color: C.muted, fontSize: "14px", padding: "12px 2px" });

    // Inline error line (card declines, validation)
    const errorEl = document.createElement("div");
    Object.assign(errorEl.style, {
      color: C.danger,
      fontSize: "13px",
      minHeight: "0",
      margin: "10px 2px 0",
      display: "none",
    });
    errorEl.setAttribute("role", "alert");

    // Pay button
    const payBtn = document.createElement("button");
    payBtn.type = "button";
    payBtn.textContent = opts.submitLabel;
    payBtn.disabled = true;
    Object.assign(payBtn.style, {
      appearance: "none",
      border: "none",
      width: "100%",
      marginTop: "16px",
      padding: "14px",
      borderRadius: "999px",
      background: C.gold,
      color: C.ink,
      fontSize: "16px",
      fontWeight: "700",
      cursor: "pointer",
      opacity: "0.5",
    });

    // Reassurance line
    const secure = document.createElement("div");
    secure.textContent = "Secured by Stripe. Your card details never touch our servers.";
    Object.assign(secure.style, {
      color: C.muted,
      fontSize: "12px",
      textAlign: "center",
      marginTop: "12px",
    });

    sheet.append(header, elementHost, loading, errorEl, payBtn, secure);
    overlay.append(sheet);
    document.body.append(overlay);

    // ---- lifecycle helpers ------------------------------------------------
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) finish("canceled");
    };
    const cleanup = () => {
      document.removeEventListener("keydown", onKey);
      try {
        paymentElement.destroy();
      } catch {
        /* element may already be gone */
      }
      overlay.remove();
    };
    const finish = (r: ConfirmResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(r);
    };
    const showError = (msg?: string) => {
      errorEl.textContent = msg || "Something went wrong. Please try again.";
      errorEl.style.display = "block";
    };
    const hideError = () => {
      errorEl.style.display = "none";
    };
    const setBusy = (b: boolean) => {
      busy = b;
      payBtn.disabled = b;
      payBtn.textContent = b ? "Processing…" : opts.submitLabel;
      payBtn.style.opacity = b ? "0.6" : "1";
      closeBtn.disabled = b;
    };

    document.addEventListener("keydown", onKey);
    closeBtn.onclick = () => {
      if (!busy) finish("canceled");
    };
    overlay.onclick = (e) => {
      if (e.target === overlay && !busy) finish("canceled");
    };
    // Move focus into the dialog so keyboard users land on it (full focus-trap
    // is deferred — the Element's own fields live in cross-origin iframes).
    sheet.tabIndex = -1;
    sheet.focus({ preventScroll: true });

    // ---- Stripe Elements --------------------------------------------------
    let paymentElement: StripePaymentElement;
    try {
      const elements = stripe.elements({ clientSecret: opts.clientSecret, appearance });
      paymentElement = elements.create("payment", {
        layout: "tabs",
        // Donations are one-off: don't surface a "save card" option on web.
        terms: { card: "never" },
      });
      paymentElement.on("ready", () => {
        loading.remove();
        payBtn.disabled = false;
        payBtn.style.opacity = "1";
      });
      paymentElement.on("loaderror", () => {
        // The Element itself failed to load (bad key / network): fail closed.
        finish("failed");
      });
      paymentElement.mount(elementHost);

      payBtn.onclick = async () => {
        if (payBtn.disabled) return;
        hideError();
        setBusy(true);
        const confirmParams = { return_url: window.location.href };
        const result =
          opts.kind === "payment"
            ? await stripe.confirmPayment({ elements, confirmParams, redirect: "if_required" })
            : await stripe.confirmSetup({ elements, confirmParams, redirect: "if_required" });

        if (result.error) {
          // Recoverable (card declined, incomplete form, etc.): keep the sheet
          // open so the donor can fix the card and try again.
          showError(result.error.message);
          setBusy(false);
          return;
        }
        const intent =
          "paymentIntent" in result ? result.paymentIntent : result.setupIntent;
        const status = intent?.status;
        if (
          status === "succeeded" ||
          status === "processing" ||
          status === "requires_capture"
        ) {
          finish("succeeded");
        } else if (status === "requires_payment_method") {
          showError("That payment didn't go through. Please try another card.");
          setBusy(false);
        } else {
          // Any other / unexpected state (e.g. requires_action that confirm*
          // didn't resolve, a canceled intent): don't claim success. Keep the
          // sheet open so the donor can retry rather than see a false thank-you.
          showError("We couldn't confirm your payment. Please try again.");
          setBusy(false);
        }
      };
    } catch {
      finish("failed");
    }
  });
}

export async function confirmDonation(clientSecret: string, _ctx?: PaymentCustomer): Promise<ConfirmResult> {
  return presentSheet({
    clientSecret,
    kind: "payment",
    title: "Complete your gift",
    submitLabel: "Give securely",
  });
}

export async function presentSetupSheet(
  p: { setupIntentClientSecret: string } & PaymentCustomer
): Promise<ConfirmResult> {
  return presentSheet({
    clientSecret: p.setupIntentClientSecret,
    kind: "setup",
    title: "Add a card",
    submitLabel: "Save card",
  });
}
