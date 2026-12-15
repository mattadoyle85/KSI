import { useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

const ORG_TYPES = [
  "US 501(c)(3) public charity",
  "US church or religious organisation",
  "UK registered charity",
  "Canadian registered charity",
  "International NGO",
  "Other registered non-profit",
];
const COUNTRIES = ["United States", "United Kingdom", "Canada", "Kenya", "Uganda", "Poland", "Other"];

function Label({ children }: { children: string }) {
  return <Text className="font-semibold text-foreground mb-2">{children}</Text>;
}
function Helper({ children }: { children: string }) {
  return <Text className="text-sm text-muted mt-2 leading-5">{children}</Text>;
}
const inputClass = "bg-foreground/5 border border-border rounded-2xl px-4 text-foreground";

function Field({ label, placeholder, value, onChange, helper, keyboardType }: {
  label: string; placeholder: string; value: string; onChange: (v: string) => void; helper?: string;
  keyboardType?: "email-address" | "phone-pad" | "url" | "default";
}) {
  const tc = useThemeColors();
  return (
    <View>
      <Label>{label}</Label>
      <TextInput className={`${inputClass} h-14`} placeholder={placeholder} placeholderTextColor={tc.muted} value={value} onChangeText={onChange} keyboardType={keyboardType} autoCapitalize={keyboardType === "email-address" || keyboardType === "url" ? "none" : "sentences"} />
      {helper ? <Helper>{helper}</Helper> : null}
    </View>
  );
}

function TextArea({ label, placeholder, value, onChange, helper }: { label: string; placeholder: string; value: string; onChange: (v: string) => void; helper?: string }) {
  const tc = useThemeColors();
  return (
    <View>
      <Label>{label}</Label>
      <TextInput className={`${inputClass} py-3 min-h-[96px]`} style={{ textAlignVertical: "top" }} multiline placeholder={placeholder} placeholderTextColor={tc.muted} value={value} onChangeText={onChange} />
      {helper ? <Helper>{helper}</Helper> : null}
    </View>
  );
}

function Select({ label, placeholder, value, options, onChange, helper }: { label: string; placeholder: string; value: string | null; options: string[]; onChange: (v: string) => void; helper?: string }) {
  const tc = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Label>{label}</Label>
      <Pressable className={`${inputClass} h-14 flex-row items-center justify-between`} onPress={() => setOpen((o) => !o)}>
        <Text style={{ color: value ? tc.foreground : tc.muted }}>{value ?? placeholder}</Text>
        <AppIcon name="chevron" size={18} color={tc.muted} />
      </Pressable>
      {open ? (
        <View className="bg-foreground/5 border border-border rounded-2xl mt-2 overflow-hidden">
          {options.map((o) => (
            <Pressable key={o} className="px-4 py-3 border-b border-border" onPress={() => { onChange(o); setOpen(false); }}>
              <Text className="text-foreground">{o}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {helper ? <Helper>{helper}</Helper> : null}
    </View>
  );
}

export default function Apply() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState({ legalName: "", taxId: "", address: "", mission: "", email: "", phone: "", website: "" });
  const [orgType, setOrgType] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [hasDoc, setHasDoc] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = () => {
    Alert.alert("Submitted for review (demo)", "In a real build this sends your application and document to KSI's reviewers via your backend.", [
      { text: "OK", onPress: () => router.replace("/(tabs)") },
    ]);
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-3 h-12 gap-2">
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}>
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Your organisation</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 18 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text className="text-[15px] leading-6 text-muted">
          A person reviews every application. Until yours is approved you can look around, but you won't be
          listed publicly, show a verified badge, or be able to raise funds.
        </Text>

        {/* You will need */}
        <View className="bg-foreground/5 border border-border rounded-2xl p-4 gap-2">
          <Text className="font-semibold text-foreground">You will need</Text>
          <Text className="text-sm text-muted leading-5">• The legal name, and the tax ID or charity registration number</Text>
          <Text className="text-sm text-muted leading-5">• The registered address and your mission statement</Text>
          <Text className="text-sm text-muted leading-5">• A registration document, as a PDF or a photo up to 5MB</Text>
          <Pressable onPress={() => router.push("/organisations")}>
            <Text className="font-semibold mt-1" style={{ color: colors.brand.bright }}>How KSI reviews organisations ›</Text>
          </Pressable>
        </View>

        <Field label="Legal name" placeholder="Living Water Mission" value={f.legalName} onChange={set("legalName")} />
        <Select label="What kind of organisation" placeholder="Choose one" value={orgType} options={ORG_TYPES} onChange={setOrgType} />
        <Field label="Tax ID / registration number" placeholder="47-2810394" value={f.taxId} onChange={set("taxId")} helper="EIN in the US, charity number elsewhere. A reviewer checks it against your registration document." />
        <Select label="Country of registration" placeholder="Choose a country" value={country} options={COUNTRIES} onChange={setCountry} />
        <TextArea label="Registered address" placeholder="Street, town or city, postcode or ZIP" value={f.address} onChange={set("address")} />
        <TextArea label="Mission statement" placeholder="We provide clean water and schooling for children in rural Kenya." value={f.mission} onChange={set("mission")} helper="What the organisation exists to do. Shown on your public page once you are approved." />
        <Field label="Contact email" placeholder="team@example.org" value={f.email} onChange={set("email")} keyboardType="email-address" helper="Where we'll write about the review. Not shown publicly." />
        <Field label="Phone (optional)" placeholder="+1 555 010 0199" value={f.phone} onChange={set("phone")} keyboardType="phone-pad" helper="Not shown publicly." />
        <Field label="Website (optional)" placeholder="https://example.org" value={f.website} onChange={set("website")} keyboardType="url" />

        {/* Registration document */}
        <View>
          <Label>Registration document</Label>
          <Pressable className={`${inputClass} h-14 flex-row items-center justify-center gap-3`} onPress={() => setHasDoc((d) => !d)}>
            <AppIcon name="document" size={20} color={hasDoc ? colors.brand.bright : tc.foreground} />
            <Text className="text-foreground font-semibold">{hasDoc ? "registration.pdf · tap to remove" : "Choose a file"}</Text>
          </Pressable>
          <Helper>An IRS determination letter, a charity register entry or a certificate of registration. PDF, Word, JPG or PNG, up to 5MB. Only KSI's reviewers can open it.</Helper>
        </View>

        <Pressable className="rounded-full py-4 items-center mt-2" style={{ backgroundColor: colors.brand.bright }} onPress={submit}>
          <Text className="font-bold text-base" style={{ color: colors.brand.deep }}>Submit for review</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
