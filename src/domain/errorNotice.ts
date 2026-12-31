// What the error sheet says at the top, and which picture goes with it, worked out from the message itself so no caller has to.
export type ErrorIcon = "offline" | "changed" | "denied" | "invite" | "signIn" | "photo" | "payment" | "expense" | "place" | "people" | "gone" | "locked" | "alert";
export type ErrorNotice = { icon: ErrorIcon; headline: string; body: string };

// Most messages open with what failed ("Couldn't save the expense. Try again."): that sentence is the headline and the rest is the body.
const LEADS = /^((?:Couldn't|You're offline|We couldn't)[^.?!]*\.)\s*(.*)$/s;

// First match wins. `headline` is used when the message does not open with its own.
const KINDS: [RegExp, ErrorIcon, string][] = [
  [/offline|couldn't reach/i, "offline", "You're offline"],
  [/someone else|just changed/i, "changed", "This just changed"],
  [/invite link|claimed this spot|under another name/i, "invite", "This invite didn't work"],
  [/^only |owner can/i, "denied", "You can't do that"],
  [/sign(ed)?[ -](you )?in|password|log out/i, "signIn", "Sign-in didn't work"],
  [/photo|picture|cover|JPEG/i, "photo", "Photo problem"],
  [/payment|still owed/i, "payment", "Payment not recorded"],
  [/isn't available|been deleted|no longer/i, "gone", "This isn't here any more"],
  [/trip is (over|completed)|can't change/i, "locked", "That can't be changed"],
  [/expense|balances/i, "expense", "Check this expense"],
  [/already on|guest|people|uses that email|your spot/i, "people", "Couldn't add them"],
  [/place|plan|item|itinerary|searches/i, "place", "That didn't work"],
];

export function errorNotice(message: string): ErrorNotice {
  const [, icon, headline] = KINDS.find(([test]) => test.test(message)) ?? [null, "alert" as const, "That didn't work"];
  const lead = LEADS.exec(message);
  return lead ? { icon, headline: lead[1], body: lead[2] } : { icon, headline, body: message };
}
