// Transactional email via Postmark (https://postmarkapp.com). Provider-based and
// env-driven so the feature can ship and deploy BEFORE email is configured:
// if the Postmark token or the from-address is unset, every send becomes a
// logged no-op (no throw, no crash). Flip it on later purely by setting the env
// vars on Render — no code change or redeploy of this module needed.
//
// Required env vars (Render → the backend service → Environment):
//   POSTMARK_SERVER_TOKEN  — a Postmark *Server* API token (Servers → your
//                            server → API Tokens). NOT the Account token.
//   EMAIL_FROM             — a verified Sender Signature or verified-domain
//                            address, e.g. "KSI <no-reply@kingdomseedinternational.org>".
// Optional:
//   POSTMARK_MESSAGE_STREAM — the message stream id; defaults to "outbound".
//
// NEVER hard-code the token or the from-address here — they come from the
// environment only, and no secret is ever committed.
import { env } from "../env.js";

export type SendEmailInput = {
  /** Recipient address. A blank/missing address is skipped, not an error. */
  to: string;
  subject: string;
  /** HTML body. */
  html: string;
  /** Plain-text fallback body. */
  text: string;
};

export type SendEmailResult =
  | { sent: true; id: string }
  | { sent: false; reason: "not_configured" | "no_recipient" | "error" };

const POSTMARK_URL = "https://api.postmarkapp.com/email";

/** True once both the Postmark token and a from-address are present. */
export function emailConfigured(): boolean {
  return Boolean(env.email.postmarkServerToken && env.email.from);
}

/**
 * Send one transactional email through Postmark. Best-effort and total: it
 * never throws. When email isn't configured yet (no token / no from-address)
 * it logs a clear warning and returns { sent: false, reason: "not_configured" }
 * so callers can proceed without a provider in place.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = (input.to ?? "").trim();
  if (!to) {
    console.warn(`[email] skipped "${input.subject}": no recipient address`);
    return { sent: false, reason: "no_recipient" };
  }
  if (!emailConfigured()) {
    console.warn(
      `[email] skipped "${input.subject}" to ${to}: email is not configured ` +
        `(set POSTMARK_SERVER_TOKEN and EMAIL_FROM on the backend to enable sending).`
    );
    return { sent: false, reason: "not_configured" };
  }
  try {
    const resp = await fetch(POSTMARK_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Postmark-Server-Token": env.email.postmarkServerToken,
      },
      body: JSON.stringify({
        From: env.email.from,
        To: to,
        Subject: input.subject,
        HtmlBody: input.html,
        TextBody: input.text,
        MessageStream: env.email.messageStream,
      }),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => "");
      console.error(`[email] Postmark send failed (${resp.status}): ${detail.slice(0, 400)}`);
      return { sent: false, reason: "error" };
    }
    const body = (await resp.json().catch(() => ({}))) as { MessageID?: string };
    return { sent: true, id: body.MessageID ?? "" };
  } catch (e) {
    console.error("[email] Postmark send threw:", e);
    return { sent: false, reason: "error" };
  }
}

/** Minimal HTML escaping for the few interpolated values in templates below. */
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * The "you're approved — finish setting up payouts" email sent to a charity's
 * contact/owner right after an admin approves it. Carries the one-time Stripe
 * onboarding link, and points at the in-app dashboard as the fallback (the link
 * is single-use and expires; the dashboard always mints a fresh one).
 */
export function charityApprovedEmail(args: {
  charityName: string;
  onboardingUrl: string;
  dashboardUrl: string;
}): { subject: string; html: string; text: string } {
  const name = esc(args.charityName);
  const link = esc(args.onboardingUrl);
  const dash = esc(args.dashboardUrl);
  const subject = `${args.charityName} is approved on KSI — finish setting up payouts`;

  const text = [
    `Good news — ${args.charityName} has been approved on Kingdom Seed.`,
    ``,
    `One more step before you can receive donations: finish setting up payouts`,
    `with Stripe. Stripe verifies your organisation and bank details so money can`,
    `reach you safely.`,
    ``,
    `Finish setting up payouts:`,
    args.onboardingUrl,
    ``,
    `This link can only be used once and expires after a while. If it stops`,
    `working, open the KSI app → Your organisation and tap "Finish setting up`,
    `payouts" to get a fresh link:`,
    args.dashboardUrl,
    ``,
    `Thank you for the work you do.`,
    `— The Kingdom Seed team`,
  ].join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;background:#FAF5F2;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1A0A08;">
    <div style="max-width:560px;margin:0 auto;padding:32px 24px;">
      <p style="font-size:14px;letter-spacing:0.08em;text-transform:uppercase;color:#EC4A23;margin:0 0 16px;font-weight:700;">Kingdom Seed</p>
      <h1 style="font-size:24px;line-height:1.25;margin:0 0 16px;color:#1A0A08;">${name} is approved 🎉</h1>
      <p style="font-size:16px;line-height:1.6;margin:0 0 16px;">
        One more step before you can receive donations: finish setting up payouts with Stripe.
        Stripe verifies your organisation and bank details so money can reach you safely.
      </p>
      <p style="margin:24px 0;">
        <a href="${link}" style="display:inline-block;background:#EC4A23;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:9999px;">
          Finish setting up payouts
        </a>
      </p>
      <p style="font-size:14px;line-height:1.6;color:#6b6257;margin:0 0 16px;">
        This link can only be used once and expires after a while. If it stops working, open the
        KSI app, go to <strong>Your organisation</strong> and tap “Finish setting up payouts” to get a
        fresh link: <a href="${dash}" style="color:#EC4A23;">${dash}</a>
      </p>
      <p style="font-size:14px;line-height:1.6;color:#6b6257;margin:24px 0 0;">
        Thank you for the work you do.<br/>— The Kingdom Seed team
      </p>
    </div>
  </body>
</html>`;

  return { subject, html, text };
}

/** Tells an admin that a founder cleared their second factor, and who did it. */
export function secondStepResetEmail(args: { byName: string; byEmail: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const by = `${args.byName} (${args.byEmail})`;
  const subject = "Your KSI two-step sign-in was reset";

  const text = [
    `${by} reset the two-step sign-in on your KSI admin account.`,
    ``,
    `Your old authenticator codes no longer work, and you'll be signed out.`,
    `Sign in to the admin console again to set up a new one.`,
    ``,
    `If you didn't ask for this, contact another KSI founder straight away and`,
    `change your password.`,
    ``,
    `— The Kingdom Seed team`,
  ].join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;background:#FAF5F2;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1A0A08;">
    <div style="max-width:560px;margin:0 auto;padding:32px 24px;">
      <p style="font-size:14px;letter-spacing:0.08em;text-transform:uppercase;color:#EC4A23;margin:0 0 16px;font-weight:700;">Kingdom Seed</p>
      <h1 style="font-size:24px;line-height:1.25;margin:0 0 16px;color:#1A0A08;">Your two-step sign-in was reset</h1>
      <p style="font-size:16px;line-height:1.6;margin:0 0 16px;">
        ${esc(by)} reset the two-step sign-in on your KSI admin account.
      </p>
      <p style="font-size:16px;line-height:1.6;margin:0 0 16px;">
        Your old authenticator codes no longer work, and you'll be signed out.
        Sign in to the admin console again to set up a new one.
      </p>
      <p style="font-size:14px;line-height:1.6;color:#6b6257;margin:0 0 16px;">
        If you didn't ask for this, contact another KSI founder straight away and change your password.
      </p>
      <p style="font-size:14px;line-height:1.6;color:#6b6257;margin:24px 0 0;">— The Kingdom Seed team</p>
    </div>
  </body>
</html>`;

  return { subject, html, text };
}
