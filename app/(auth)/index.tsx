import { Redirect } from "expo-router";

// Entry point of the auth flow — sends "/" to the login screen when signed out.
export default function AuthIndex() {
  return <Redirect href="/(auth)/login" />;
}
