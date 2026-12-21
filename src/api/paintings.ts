import { supabase } from "./supabase";

export type PaintResult = { ok: true } | { ok: false; message: string };

const MESSAGES: Record<string, string> = {
  limit: "You've made enough paintings for today. Try again tomorrow.",
  forbidden: "Only the trip owner can paint the trip.",
  busy: "The painter is busy right now. Wait a minute and try again.",
  no_credit: "Paintings need credit on the image service. Add credit and try again.",
  not_configured: "Paintings aren't available yet. Try again later.",
  model_failed: "The painting didn't come out. Try again.",
  too_big: "The painting didn't come out. Try again.",
  save_failed: "Couldn't save the painting. Try again.",
};

// Asks the server to paint the trip's destination. It takes about half a minute; the painting is attached to the trip by the server.
export async function paintTrip(tripId: string): Promise<PaintResult> {
  try {
    const { error } = await supabase.functions.invoke("generate-trip-painting", { body: { tripId } });
    if (!error) return { ok: true };
    const body: { error?: string; detail?: string } | undefined = await (error as { context?: Response }).context?.json?.().catch(() => undefined);
    const code = body?.error;
    // The server's reason for a failure is shown in development builds only.
    if (code && MESSAGES[code]) return { ok: false, message: __DEV__ && body?.detail ? `${MESSAGES[code]} [${body.detail}]` : MESSAGES[code] };
    return { ok: false, message: /network|fetch/i.test(error.message) ? "You're offline. Try again when you're back online." : "Couldn't paint the trip. Try again." };
  } catch {
    return { ok: false, message: "You're offline. Try again when you're back online." };
  }
}
