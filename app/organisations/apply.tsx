import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { COMMON_COUNTRIES, searchCountries, type Country } from "@/features/organisations/countries";
import {
  FIELD_LABELS,
  describeSubmitError,
  submitApplication,
  validateApplication,
  type ApplicationForm,
  type FieldErrors,
  type SubmitError,
} from "@/features/organisations/application";
import {
  canUploadDocument,
  describeUploadError,
  pickDocument,
  uploadDocument,
  type PickedDocument,
} from "@/features/organisations/document";

const ORG_TYPES = [
  "US 501(c)(3) public charity",
  "US church or religious organisation",
  "UK registered charity",
  "Canadian registered charity",
  "International NGO",
  "Other registered non-profit",
];
const OTHER_COUNTRY = "Other";
const COUNTRY_OPTIONS = [...COMMON_COUNTRIES.map((c) => c.name), OTHER_COUNTRY];

const EMPTY_FORM: ApplicationForm = {
  legalName: "", orgType: null, taxId: "", country: null, address: "", mission: "", email: "", phone: "", website: "",
};

function Label({ children }: { children: string }) {
  return <Text className="font-semibold text-foreground mb-2">{children}</Text>;
}
function Helper({ children }: { children: string }) {
  return <Text className="text-sm text-muted mt-2 leading-5">{children}</Text>;
}
function FieldError({ children }: { children?: string }) {
  const tc = useThemeColors();
  return children ? <Text role="alert" className="text-sm font-semibold mt-2 leading-5" style={{ color: tc.danger }}>{children}</Text> : null;
}
/** Alert.alert does nothing on web, so every message is drawn on the page. */
function Notice({ tone, title, children }: { tone: "error" | "info"; title: string; children: string }) {
  const tc = useThemeColors();
  return (
    <View role={tone === "error" ? "alert" : undefined} accessibilityLiveRegion="polite" className="bg-foreground/5 border rounded-2xl p-4 gap-1" style={{ borderColor: tone === "error" ? tc.danger : colors.brand.bright }}>
      <Text className="font-semibold text-foreground">{title}</Text>
      <Text className="text-sm text-muted leading-5">{children}</Text>
    </View>
  );
}
function SecondaryButton({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable role="button" disabled={disabled} className="rounded-full border border-border py-4 px-4 items-center" style={{ opacity: disabled ? 0.6 : 1 }} onPress={onPress}>
      <Text className="font-semibold text-foreground" numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
const inputClass = "bg-foreground/5 border rounded-2xl px-4 text-foreground";
const borderClass = (error?: string) => (error ? "border-danger" : "border-border");

function Field({ label, placeholder, value, onChange, helper, error, keyboardType }: {
  label: string; placeholder: string; value: string; onChange: (v: string) => void; helper?: string; error?: string;
  keyboardType?: "email-address" | "phone-pad" | "url" | "default";
}) {
  const tc = useThemeColors();
  return (
    <View>
      <Label>{label}</Label>
      <TextInput aria-label={label} className={`${inputClass} ${borderClass(error)} h-14`} placeholder={placeholder} placeholderTextColor={tc.muted} value={value} onChangeText={onChange} keyboardType={keyboardType} autoCapitalize={keyboardType === "email-address" || keyboardType === "url" ? "none" : "sentences"} />
      <FieldError>{error}</FieldError>
      {helper ? <Helper>{helper}</Helper> : null}
    </View>
  );
}

function TextArea({ label, placeholder, value, onChange, helper, error }: { label: string; placeholder: string; value: string; onChange: (v: string) => void; helper?: string; error?: string }) {
  const tc = useThemeColors();
  return (
    <View>
      <Label>{label}</Label>
      <TextInput aria-label={label} className={`${inputClass} ${borderClass(error)} py-3 min-h-[96px]`} style={{ textAlignVertical: "top" }} multiline placeholder={placeholder} placeholderTextColor={tc.muted} value={value} onChangeText={onChange} />
      <FieldError>{error}</FieldError>
      {helper ? <Helper>{helper}</Helper> : null}
    </View>
  );
}

function Select({ label, placeholder, value, options, onChange, helper, error }: { label: string; placeholder: string; value: string | null; options: string[]; onChange: (v: string) => void; helper?: string; error?: string }) {
  const tc = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Label>{label}</Label>
      <Pressable role="button" aria-label={label} aria-expanded={open} className={`${inputClass} ${borderClass(error)} h-14 flex-row items-center justify-between`} onPress={() => setOpen((o) => !o)}>
        <Text style={{ color: value ? tc.foreground : tc.muted }}>{value ?? placeholder}</Text>
        <AppIcon name="chevron" size={18} color={tc.muted} />
      </Pressable>
      {open ? (
        <View className="bg-foreground/5 border border-border rounded-2xl mt-2 overflow-hidden">
          {options.map((o) => (
            <Pressable key={o} role="button" className="px-4 py-3 border-b border-border" onPress={() => { onChange(o); setOpen(false); }}>
              <Text className="text-foreground">{o}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <FieldError>{error}</FieldError>
      {helper ? <Helper>{helper}</Helper> : null}
    </View>
  );
}

/**
 * Always yields a real country: "Other" opens a search instead of being an
 * answer, because the country decides where Stripe opens the charity's account.
 */
function CountryField({ value, onChange, error }: { value: Country | null; onChange: (c: Country | null) => void; error?: string }) {
  const [other, setOther] = useState(false);
  const [query, setQuery] = useState("");
  const matches = searchCountries(query);
  const searching = other && !value;
  return (
    <View className="gap-3">
      <Select
        label={FIELD_LABELS.country}
        placeholder="Choose a country"
        value={value?.name ?? (other ? OTHER_COUNTRY : null)}
        options={COUNTRY_OPTIONS}
        onChange={(name) => {
          setOther(name === OTHER_COUNTRY);
          setQuery("");
          onChange(COMMON_COUNTRIES.find((c) => c.name === name) ?? null);
        }}
        error={searching ? undefined : error}
      />
      {searching ? (
        <View>
          <Field label="Which country?" placeholder="Start typing its name" value={query} onChange={setQuery} error={error} helper={query.trim() && !matches.length ? "No country matches that. Check the spelling." : "Pick it from the list that appears."} />
          {matches.length ? (
            <View className="bg-foreground/5 border border-border rounded-2xl mt-2 overflow-hidden">
              {matches.map((c) => (
                <Pressable key={c.code} role="button" className="px-4 py-3 border-b border-border" onPress={() => onChange(c)}>
                  <Text className="text-foreground">{c.name}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function Apply() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [f, setF] = useState<ApplicationForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [doc, setDoc] = useState<PickedDocument | null>(null);
  const [docError, setDocError] = useState<string | undefined>();
  // True only once the server has confirmed it stored the document.
  const [docSent, setDocSent] = useState(false);
  const [docAvailable, setDocAvailable] = useState(true);
  const [charityId, setCharityId] = useState<string | null>(null);
  const [goToSignIn, setGoToSignIn] = useState(false);
  // Two taps can land before `busy` re-renders, so the lock itself is a ref.
  const inFlight = useRef(false);

  // Without an API this stays a demo: anyone can look through it and "submit".
  const live = env.apiConfigured;
  const signedIn = !!user && user.id !== "guest";

  useEffect(() => {
    if (!live) return;
    let current = true;
    canUploadDocument().then((ok) => current && setDocAvailable(ok));
    return () => { current = false; };
  }, [live]);

  const chooseDocument = async () => {
    const picked = await pickDocument();
    if (!picked) return; // backed out: keep whatever was there
    setDoc("document" in picked ? picked.document : null);
    setDocError("error" in picked ? picked.error : undefined);
  };
  const removeDocument = () => {
    setDoc(null);
    setDocError(undefined);
  };

  const sendDocument = async (id: string, file: PickedDocument) => {
    setDocError(undefined);
    try {
      await uploadDocument(id, file);
      setDocSent(true);
    } catch (e) {
      setDocError(describeUploadError(e));
    }
  };
  /** After the application went through but its document didn't. */
  const retryDocument = async () => {
    if (inFlight.current || !charityId || !doc) return;
    inFlight.current = true;
    setBusy(true);
    await sendDocument(charityId, doc);
    inFlight.current = false;
    setBusy(false);
  };

  const set = <K extends keyof ApplicationForm>(k: K) => (v: ApplicationForm[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  // The sign-in screens only exist while nobody is signed in, so a guest or an
  // expired session has to be cleared first. Pushing keeps this form mounted
  // underneath, and signing in lands back on it with the answers intact.
  const signIn = () => {
    setSubmitError(null);
    if (user) signOut();
    setGoToSignIn(true);
  };
  useEffect(() => {
    if (!goToSignIn || user) return;
    setGoToSignIn(false);
    router.push("/(auth)");
  }, [goToSignIn, user]);

  const submit = async () => {
    if (!live) return setSubmitted(true);
    if (inFlight.current || submitted) return;
    const found = validateApplication(f);
    setErrors(found);
    setSubmitError(null);
    if (Object.keys(found).length) return;

    inFlight.current = true;
    setBusy(true);
    try {
      const { charityId: id } = await submitApplication(f);
      setCharityId(id);
      // The application is in from here on, so a document that fails is reported
      // on the next screen, where it can be sent again without re-applying.
      if (doc && docAvailable) await sendDocument(id, doc);
      setSubmitted(true);
    } catch (e) {
      setSubmitError(describeSubmitError(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const invalid = (Object.keys(FIELD_LABELS) as (keyof ApplicationForm)[]).filter((k) => errors[k]);
  const needsSignIn = live && (!signedIn || !!submitError?.needsSignIn);

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-3 h-12 gap-2">
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}>
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Your organisation</Text>
      </View>

      {submitted ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 18 }}>
          {live ? (
            <>
              <Notice tone="info" title="Application received">
                {`${f.legalName.trim()} is now pending review. We'll write to ${f.email.trim()} about it.`}
              </Notice>
              {docSent ? (
                <Notice tone="info" title="Your registration document was sent">
                  {`${doc?.name ?? "It"} is attached to your application. Only KSI's admins can open it.`}
                </Notice>
              ) : docAvailable ? (
                <>
                  {docError ? (
                    <Notice tone="error" title="Your registration document was not sent">{docError}</Notice>
                  ) : (
                    <Notice tone="info" title="No registration document was sent">
                      {doc ? `${doc.name} is ready to send.` : "A reviewer will need to see it. You can attach it now."}
                    </Notice>
                  )}
                  {doc ? (
                    <SecondaryButton label={busy ? "Sending…" : `Send ${doc.name}`} disabled={busy} onPress={retryDocument} />
                  ) : null}
                  <SecondaryButton label={doc ? "Choose a different file" : "Choose a file"} disabled={busy} onPress={chooseDocument} />
                </>
              ) : (
                <Notice tone="info" title="Your registration document was not sent">
                  Documents can't be uploaded at the moment. Keep it ready, as a reviewer will need to see it.
                </Notice>
              )}
            </>
          ) : (
            <Notice tone="info" title="Submitted for review (demo)">
              In a real build this sends your application to KSI's reviewers via your backend. Nothing was sent.
            </Notice>
          )}
          <Pressable role="button" className="rounded-full py-4 items-center mt-2" style={{ backgroundColor: colors.brand.bright }} onPress={() => router.replace("/(tabs)")}>
            <Text className="font-bold text-base" style={{ color: colors.brand.deep }}>Done</Text>
          </Pressable>
        </ScrollView>
      ) : (
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 18 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text className="text-[15px] leading-6 text-muted">
          A person reviews every application. Until yours is approved you can look around, but you won't be
          listed publicly, show a verified badge, or be able to raise funds.
        </Text>

        {live && !signedIn ? (
          <Notice tone="info" title="Sign in to apply">
            Your application is linked to your KSI account, so you need to be signed in to submit it.
          </Notice>
        ) : null}

        {/* You will need */}
        <View className="bg-foreground/5 border border-border rounded-2xl p-4 gap-2">
          <Text className="font-semibold text-foreground">You will need</Text>
          <Text className="text-sm text-muted leading-5">• The legal name, and the tax ID or charity registration number</Text>
          <Text className="text-sm text-muted leading-5">• The registered address and your mission statement</Text>
          <Text className="text-sm text-muted leading-5">• A registration document, as a PDF, JPG or PNG up to 5MB</Text>
          <Pressable onPress={() => router.push("/organisations")}>
            <Text className="font-semibold mt-1 text-accentText">How KSI reviews organisations ›</Text>
          </Pressable>
        </View>

        <Field label={FIELD_LABELS.legalName} placeholder="Living Water Mission" value={f.legalName} onChange={set("legalName")} error={errors.legalName} />
        <Select label={FIELD_LABELS.orgType} placeholder="Choose one" value={f.orgType} options={ORG_TYPES} onChange={set("orgType")} error={errors.orgType} />
        <Field label={FIELD_LABELS.taxId} placeholder="47-2810394" value={f.taxId} onChange={set("taxId")} error={errors.taxId} helper="EIN in the US, charity number elsewhere. A reviewer checks it against your registration document." />
        <CountryField value={f.country} onChange={set("country")} error={errors.country} />
        <TextArea label={FIELD_LABELS.address} placeholder="Street, town or city, postcode or ZIP" value={f.address} onChange={set("address")} error={errors.address} />
        <TextArea label={FIELD_LABELS.mission} placeholder="We provide clean water and schooling for children in rural Kenya." value={f.mission} onChange={set("mission")} error={errors.mission} helper="What the organisation exists to do. Shown on your public page once you are approved." />
        <Field label={FIELD_LABELS.email} placeholder="team@example.org" value={f.email} onChange={set("email")} error={errors.email} keyboardType="email-address" helper="Where we'll write about the review. Not shown publicly." />
        <Field label="Phone (optional)" placeholder="+1 555 010 0199" value={f.phone} onChange={set("phone")} error={errors.phone} keyboardType="phone-pad" helper="Not shown publicly." />
        <Field label="Website (optional)" placeholder="https://example.org" value={f.website} onChange={set("website")} error={errors.website} keyboardType="url" />

        {/* Registration document */}
        <View>
          <Label>Registration document</Label>
          {docAvailable ? (
            <>
              <Pressable
                role="button"
                aria-label={doc ? `Registration document: ${doc.name}. Choose a different file` : "Registration document: choose a file"}
                disabled={busy}
                className={`${inputClass} ${borderClass(docError)} min-h-[56px] py-3 flex-row items-center justify-center gap-3`}
                onPress={chooseDocument}
              >
                <AppIcon name="document" size={20} color={doc ? colors.brand.bright : tc.foreground} />
                <Text className="text-foreground font-semibold shrink" numberOfLines={1}>{doc ? doc.name : "Choose a file"}</Text>
              </Pressable>
              {doc ? (
                <Pressable role="button" aria-label={`Remove ${doc.name}`} disabled={busy} hitSlop={8} className="self-start mt-2" onPress={removeDocument}>
                  <Text className="text-sm font-semibold text-muted">Remove file</Text>
                </Pressable>
              ) : null}
              <FieldError>{docError}</FieldError>
              <Helper>An IRS determination letter, a charity register entry or a certificate of registration. PDF, JPG or PNG, up to 5MB. Only KSI's admins can open it.</Helper>
            </>
          ) : (
            <Helper>You can't attach it at the moment, so it won't be sent with this application. Keep it ready, as a reviewer will need to see it: an IRS determination letter, a charity register entry or a certificate of registration.</Helper>
          )}
        </View>

        {invalid.length ? (
          <Notice tone="error" title="A few details need fixing">{invalid.map((k) => FIELD_LABELS[k]).join(", ")}</Notice>
        ) : null}
        {submitError ? <Notice tone="error" title="There was a problem">{submitError.message}</Notice> : null}

        <Pressable role="button" disabled={busy} aria-busy={busy} className="rounded-full py-4 items-center mt-2" style={{ backgroundColor: colors.brand.bright, opacity: busy ? 0.6 : 1 }} onPress={needsSignIn ? signIn : submit}>
          <Text className="font-bold text-base" style={{ color: colors.brand.deep }}>{busy ? "Submitting…" : needsSignIn ? "Sign in to submit" : "Submit for review"}</Text>
        </Pressable>
      </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}
