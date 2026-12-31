import { errorNotice } from "./errorNotice";

test.each([
  ["You're offline. Check your connection and try again.", "offline", "You're offline."],
  ["Couldn't save the expense. Try again.", "expense", "Couldn't save the expense."],
  ["Couldn't upload the photo. Try again.", "photo", "Couldn't upload the photo."],
  ["Someone else just changed this plan. Go back to see the latest, then edit again.", "changed", "This just changed"],
  ["Only the trip owner can change the dates.", "denied", "You can't do that"],
  ["This invite link has expired. Ask the trip owner for a new one.", "invite", "This invite didn't work"],
  ["That email and password don't match. Check them and try again.", "signIn", "Sign-in didn't work"],
  ["That's more than is still owed. Enter a smaller amount.", "payment", "Payment not recorded"],
  ["This trip has already been deleted.", "gone", "This isn't here any more"],
  ["No.", "alert", "That didn't work"],
])("%s", (message, icon, headline) => {
  const notice = errorNotice(message);
  expect(notice).toMatchObject({ icon, headline });
  // Nothing of the message is lost: it is either the whole body, or the headline followed by the body.
  expect([notice.body, `${notice.headline} ${notice.body}`.trim()]).toContain(message);
});
