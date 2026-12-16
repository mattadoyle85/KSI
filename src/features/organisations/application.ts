/**
 * The "apply to raise funds" form: validation, the request body for
 * `POST /charities/apply`, and readable errors. Kept apart from the screen so
 * the rules can be exercised without rendering it.
 */
import { api, ApiError, endpoints } from "@/lib/api";
import { getFirebaseAuth } from "@/lib/firebase";
import { tokenStore } from "@/lib/storage";
import type { Country } from "./countries";

export type ApplicationForm = {
  legalName: string;
  orgType: string | null;
  taxId: string;
  country: Country | null;
  address: string;
  mission: string;
  email: string;
  phone: string;
  website: string;
};

export type FieldErrors = Partial<Record<keyof ApplicationForm, string>>;

export const FIELD_LABELS: Record<keyof ApplicationForm, string> = {
  legalName: "Legal name",
  orgType: "What kind of organisation",
  taxId: "Tax ID / registration number",
  country: "Country of registration",
  address: "Registered address",
  mission: "Mission statement",
  email: "Contact email",
  phone: "Phone",
  website: "Website",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WEBSITE = /^https?:\/\/[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i;

/** People type "example.org"; store a link a reviewer can open. */
function normaliseWebsite(v: string): string {
  const s = v.trim();
  return !s || /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
}

export function validateApplication(f: ApplicationForm): FieldErrors {
  const e: FieldErrors = {};
  if (!f.legalName.trim()) e.legalName = "Enter the organisation's legal name.";
  if (!f.orgType) e.orgType = "Choose the kind of organisation.";
  if (!f.taxId.trim()) e.taxId = "Enter the tax ID or registration number.";
  if (!f.country) e.country = "Choose the country it is registered in.";
  if (!f.address.trim()) e.address = "Enter the registered address.";
  if (!f.mission.trim()) e.mission = "Enter the mission statement.";
  if (!f.email.trim()) e.email = "Enter a contact email.";
  else if (!EMAIL.test(f.email.trim())) e.email = "Enter a valid email, like team@example.org.";
  if (f.phone.trim() && f.phone.replace(/\D/g, "").length < 6) e.phone = "Enter a full phone number, or leave it empty.";
  if (f.website.trim() && !WEBSITE.test(normaliseWebsite(f.website))) {
    e.website = "Enter a web address like https://example.org, or leave it empty.";
  }
  return e;
}

/**
 * The server reads name, legalName, country and type; it stores the whole body
 * in `charity_applications.payload` for the reviewer. Call only with a form
 * that passed validateApplication.
 */
export function toApplicationBody(f: ApplicationForm) {
  if (!f.country || !f.orgType) throw new Error("application is incomplete");
  const legalName = f.legalName.trim();
  return {
    // The form asks for one name, so the public name starts as the legal one.
    name: legalName,
    legalName,
    type: f.orgType,
    country: f.country.code,
    countryName: f.country.name,
    taxId: f.taxId.trim(),
    address: f.address.trim(),
    mission: f.mission.trim(),
    email: f.email.trim(),
    phone: f.phone.trim() || null,
    website: normaliseWebsite(f.website) || null,
    // There is no private document upload yet, so tell the reviewer outright.
    documentAttached: false,
  };
}

export async function submitApplication(f: ApplicationForm) {
  // Firebase ID tokens last an hour and the stored copy is only as fresh as the
  // last refresh, so renew it here rather than fail a form that took a while.
  const fbUser = getFirebaseAuth()?.currentUser;
  if (fbUser) tokenStore.set(await fbUser.getIdToken());
  return api.post<{ charityId: string; status: string }>(endpoints.charities.apply, toApplicationBody(f));
}

const EXPIRED = "Your sign-in has expired. Sign in again to submit; what you've typed stays here.";

export type SubmitError = { message: string; needsSignIn: boolean };

export function describeSubmitError(e: unknown): SubmitError {
  if (e instanceof ApiError) {
    const detail = (e.body as { error?: unknown } | null)?.error;
    if (e.status === 401) {
      return { message: EXPIRED, needsSignIn: true };
    }
    if (e.status === 403) {
      return { message: "This account can't submit an application. Write to trust@kingdomseedinternational.org if you think that's wrong.", needsSignIn: false };
    }
    // The only conflict the server reports: one approved charity per account.
    if (e.status === 409) {
      return { message: "This account already runs an approved organisation, so this application wasn't submitted. Write to trust@kingdomseedinternational.org if you need to add another.", needsSignIn: false };
    }
    if (e.status >= 400 && e.status < 500) {
      return { message: `The application wasn't accepted${typeof detail === "string" ? `: ${detail}` : ""}. Check your details and try again.`, needsSignIn: false };
    }
    return { message: "Something went wrong on our side and your application may not have been saved. Please try again in a few minutes.", needsSignIn: false };
  }
  // Firebase couldn't renew the session (account disabled, password changed…).
  const code = (e as { code?: unknown } | null)?.code;
  if (typeof code === "string" && code.startsWith("auth/") && code !== "auth/network-request-failed") {
    return { message: EXPIRED, needsSignIn: true };
  }
  // fetch rejected: the request, or only its reply, was lost.
  return { message: "We couldn't reach KSI to confirm your application. Check your connection and try again.", needsSignIn: false };
}
