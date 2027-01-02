// Who is signed in couldn't be checked just now: the sign-in service didn't answer. That is not "signed out" (2027-01-02).
// "Too many requests" and a paused project are no answer either (2027-01-02): taken as one, they ended name-only accounts for good.
type AuthError = { name?: string; status?: number } | null | undefined;
export const notAnswered = (e: AuthError) => e?.name === "AuthRetryableFetchError" || e?.status === 429 || (e?.status ?? 0) >= 500;
export const CANT_CHECK = "Split Tea can't be reached just now. Try again in a minute.";

// Waits for the answer only so long: the phone gives up after 15 to 20 seconds, and the library alone goes on for 25.
export async function within<T>(ms: number, answer: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([answer, new Promise<null>((done) => { timer = setTimeout(() => done(null), ms); })]);
  } finally {
    clearTimeout(timer);
  }
}

// Supabase keeps the session in cookies named like this, in pieces when it is long.
export const hasSession = (cookieNames: string[]) => cookieNames.some((n) => /^sb-.+-auth-token(\.\d+)?$/.test(n));

// What a name-only account is told where it would be replaced by another one: it has no email, so nobody could ever get back in.
export const KEEP_NAME_ONLY =
  "This browser already has a name-only account, and this would end it for good. Open your groups, then add an email on your profile or sign out there first.";

// Why an emailed link led to the sign-in page (src/app/auth/callback/route.ts sends ?error=confirm).
export function linkNotice(search: string): string | null {
  return new URLSearchParams(search).get("error") === "confirm"
    ? "That link didn't work. It may be too old or used before, or it was opened in another browser than the one you asked for it in. To get a new one, open “Sign in” below and tap “Forgot password?”."
    : null;
}

// Shown instead of the sign-in page while the service doesn't answer. Plain HTML: it must not depend on anything else.
export const TRY_AGAIN = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Try again | Split Tea</title><body style="font:16px/1.5 system-ui,sans-serif;margin:0;background:#f6f7f6;color:#111">
<div style="background:#0e7a63;color:#fff;padding:14px 16px;font-weight:700">Split Tea</div>
<div style="max-width:640px;margin:0 auto;padding:20px 16px"><h1 style="font-size:22px;margin:0 0 8px">Split Tea can't be reached just now</h1>
<p>You are still signed in and nothing is lost. Try again in a minute.</p>
<p><a href="" style="color:#0b6b59;font-weight:600">Try again</a></p></div></body></html>`;
