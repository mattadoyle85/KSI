/**
 * Holds a sign-in credential that is waiting to be attached to an existing
 * account: someone chose Google, but their email already has an account here, so
 * they must first prove it's theirs by signing in to it.
 *
 * Memory only, on purpose: never write this to storage, a URL or a log. Kept
 * free of Firebase and React imports so the rules below can be tested alone
 * (firebasePendingLink.test.ts).
 */
export function sameEmail(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = (a ?? "").trim().toLowerCase();
  return x !== "" && x === (b ?? "").trim().toLowerCase();
}

export function createPendingLink<Credential>() {
  let pending: { email: string; credential: Credential } | null = null;
  return {
    hold(email: string, credential: Credential) {
      pending = { email: email.trim(), credential };
    },
    /** The email that has to be signed in to, or null when nothing is waiting. */
    email: (): string | null => pending?.email ?? null,
    drop() {
      pending = null;
    },
    /**
     * Call once someone has signed in. Hands the credential over only if they
     * signed in to the same email, and forgets it either way.
     */
    takeFor(signedInEmail: string | null | undefined): Credential | null {
      const held = pending;
      pending = null;
      return held && sameEmail(held.email, signedInEmail) ? held.credential : null;
    },
  };
}
