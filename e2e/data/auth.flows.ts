import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const AUTH_FLOWS = [
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-up-and-verify",
    outcome:
      "A visitor signs up and waits on the verify page without a session, and the one verification email's link confirms the address and signs them into /app",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title:
          "email verification › a new account waits on the verify page without a session, and its link confirms the address and signs it in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "verification-on-another-device",
    outcome: "A confirmation link opened on another device unlocks the app that is open on the first one within seconds, without a reload",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title: "email verification › a confirmation link opened on another device reaches the app that waits for it within seconds",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "verification-link-single-use",
    outcome: "A verification link opened again after signing out signs nobody in and says the address is already confirmed",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title:
          "email verification › a new account waits on the verify page without a session, and its link confirms the address and signs it in",
      },
      {
        spec: "auth-journeys.spec.ts",
        title:
          "the verify page › names the address of a link that no longer works and leads with a new one, and says when the address is already confirmed",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "verification-invalid-token",
    outcome:
      "A wrong or expired verification token says the link no longer works, names the address it carried, leads with a new link, offers sign-in and creates no session",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-journeys.spec.ts",
        title:
          "the verify page › names the address of a link that no longer works and leads with a new one, and says when the address is already confirmed",
      },
      { spec: "auth.spec.ts", title: "the verify page › verify-email page with an invalid token offers sign-in and resend recovery" },
      {
        spec: "auth.spec.ts",
        title: "the verify page › localized verification errors preserve the locale and ignore an untrusted callback URL",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "verification-resend",
    outcome:
      "Signing up again with an unverified address sends a link for that sign-up, and pressing Resend sends a new verification email whose link works",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title: "email verification › repeating signup for an unconfirmed email sends another link to the inbox and resend still works",
      },
      {
        spec: "auth.spec.ts",
        title:
          "sign-up with an address that is taken › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "verification-resend-limit",
    outcome:
      "Resend waits out a countdown between sends, and once the page has asked for the hourly number of links to the address it sends no more and says when to try again",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-journeys.spec.ts",
        title:
          "the verify page › resends to the address of a new sign-up after a countdown, and says so honestly once the page has asked for the hourly number of links",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "verification-elsewhere",
    outcome:
      "A verify page left open after sign-up continues to its return path by itself once the link, opened in another tab of the same browser, signs it in",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "auth-journeys.spec.ts", title: "the verify page › continues by itself once the link is opened in another tab" }],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-up-taken-address",
    outcome:
      "Signing up with the address of a confirmed account creates no second account and no session, shows the same screen as for an unconfirmed one, and emails the account a sign-in link and a reset link instead",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title:
          "sign-up with an address that is taken › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "pre-registered-address",
    outcome:
      "A sign-up with an address whose account nobody has confirmed changes the account only through its own link: opening it sets the later password, so the earlier password stops working and the link signs the later registrant in with their own",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title:
          "email verification › a later sign-up for an address nobody has confirmed sets its password only through its own link, so the earlier password stops working and the link signs the later one in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-up-password-rules",
    outcome:
      "The sign-up form ticks off the length rule as the visitor types, and refuses a password that is too short or found in a known data breach under the password field, creating no account",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title: "the sign-up page › sign-up page shows its own headline and ticks off the password length as the visitor types",
      },
      {
        spec: "form-validation.spec.ts",
        title: "form validation timing › a password that is too short or found in a known data breach is refused under the password field",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "form-error-timing",
    outcome:
      "A field reports its mistake only once the visitor leaves it, clears it on the keystroke that fixes it, and a submit with mistakes shows every error and focuses the first field while the button stays enabled",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "form-validation.spec.ts",
        title:
          "form validation timing › a password being typed updates the requirement live but is reported only after the visitor leaves it",
      },
      {
        spec: "form-validation.spec.ts",
        title:
          "form validation timing › Continue stays enabled, and pressing it with mistakes reveals every error and focuses the first field",
      },
      {
        spec: "form-validation.spec.ts",
        title: "form validation timing › sign-in reports an invalid email only after the visitor leaves the field",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "typed-before-the-form-loads",
    outcome:
      "Text typed into the sign-up form before its script arrives is kept and Enter sends nothing until it has loaded: a field already left is checked as if just left, the field still being typed in is not, and the form sends what was typed",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "form-validation.spec.ts",
        title:
          "a form that is still loading › keeps what is typed before the sign-up form loads, sends nothing on Enter until then, checks a field left early and sends what was typed",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-up-email-suggestion",
    outcome: "After a misspelt email domain, sign-up suggests the likely address once the field is left, and one press fills it in",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "form-validation.spec.ts",
        title: "form validation timing › a misspelt email domain gets a suggestion once the visitor leaves the field",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-in-with-password",
    outcome:
      "A verified account signs in with its email and password and lands in its workspace: /admin for staff with two-factor authentication, the two-factor step for staff without it, /app for a customer",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "workspaces.spec.ts", title: "admin can sign in and load the permitted workspace" },
      { spec: "workspaces.spec.ts", title: "customer can sign in and load the permitted workspace" },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-in-wrong-password",
    outcome:
      "A wrong password is refused with one short alert above the button and no links inside it, the Forgot password? link beside the password field stands out, and no session is created",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-journeys.spec.ts",
        title:
          "signing in again › keeps a wrong password on the page as one short message, and the reset beside the password keeps the address and the return path all the way back",
      },
      {
        spec: "auth.spec.ts",
        title:
          "sign-up with an address that is taken › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-in-last-used",
    outcome: "The sign-in page lists GitHub first and marks the way the browser signed in last time",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-journeys.spec.ts",
        title: "signing in again › lists GitHub first and marks the way the visitor signed in last time",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "session-ended",
    outcome: "A visitor whose session ended is sent to sign-in, which says so and names the page it returns to",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "auth-journeys.spec.ts", title: "signing in again › says a session ended and names the page it returns to" },
      {
        spec: "auth-routing.spec.ts",
        title: "a client navigation once the cached session is stale rechecks an ended session despite cached workspace data",
      },
      {
        spec: "auth-routing.spec.ts",
        title: "a pointer on a workspace link that finds the ended session leaves the workspace without a click, saying the session ended",
      },
      {
        spec: "auth-routing.spec.ts",
        title:
          "signing out in one tab takes the other one to sign-in when the visitor comes back to it after a minute, saying the session ended",
      },
      {
        spec: "auth-routing.spec.ts",
        title:
          "a workspace read refused because the session ended elsewhere sends the visitor to sign-in without retrying it, saying the session ended",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "header-account",
    outcome:
      "A signed-in visitor sees Your account instead of Sign in in the site header, the footer and the mobile menu, and it opens /admin for an admin and /app for a customer, in the visitor's language",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-journeys.spec.ts",
        title:
          "signing in again › leads a signed-in admin from Your account in the header, the footer and the mobile menu to their workspace",
      },
      {
        spec: "auth-journeys.spec.ts",
        title:
          "signing in again › leads a signed-in customer from Your account in the header, the footer and the mobile menu to their workspace",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link › says Your account before any script runs for a signed-in visitor, and Sign in for everyone else",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link, pressed early › leads a signed-in admin from Your account, pressed before any script runs, to the admin console",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link, pressed early › leads a signed-in customer from Your account, pressed while the session is still loading, to the workspace",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "header-account-steady",
    outcome:
      "The header's links stay in place from the first paint on, whether the visitor is signed in or not, in every language, the account link is spaced like the others, and a signed-out visitor's pages ask for no session",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link › keeps every header link in place at / while the page loads, signed out and signed in, and spaces the account link like the others",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link › keeps every header link in place at /pl-PL while the page loads, signed out and signed in, and spaces the account link like the others",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's session check › asks for no session after sign-out, though the browser keeps the last sign-in method, and asks once while signed in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "header-account-ended",
    outcome:
      "A browser whose session ended elsewhere sees Sign in again once the page has checked, and Your account leads it to the sign-in form",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "header-session.spec.ts",
        title:
          "the header's session check › turns Your account back to Sign in once the check finds that the session behind the cookie has ended, laid out as for any signed-out visitor, and asks no more after",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link, pressed early › leads a visitor whose session has ended from Your account, pressed before any script runs, to the sign-in form, which clears the cookie",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-in-unverified",
    outcome:
      "An unverified account that signs in gets a fresh verification email and is sent to verify its address, and the emailed link signs it into /app",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "a user the admin adds verifies their email, signs in and is signed out when the admin revokes every session",
      },
      {
        spec: "auth.spec.ts",
        title:
          "sign-up with an address that is taken › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-out",
    outcome: "Signing out ends the session, and /app, /app/settings and /app/license then lead to sign-in with the page as the return path",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "workspaces.spec.ts", title: "customer can use the mobile app sidebar and signing out protects both app pages" },
      { spec: "license.spec.ts", title: "customer opens the licence from the mobile app sidebar and signing out protects it" },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "return-after-sign-in",
    outcome: "A signed-out visitor sent from a workspace page to sign-in lands back on that page after signing in, in English and Polish",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-redirect.spec.ts",
        title: "returning after sign-in › a signed-out visitor who opens /app/settings signs in and lands back on it",
      },
      {
        spec: "auth-redirect.spec.ts",
        title: "returning after sign-in › a signed-out visitor who opens /pl-PL/app/settings signs in and lands back on it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "return-path-across-sign-up",
    outcome: "The return path survives switching from sign-in to sign-up and back",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-redirect.spec.ts",
        title: "returning after sign-in › the return path survives the switch from sign-in to sign-up and back",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "signed-in-skips-auth-pages",
    outcome:
      "A signed-in account that opens sign-in or sign-up, directly or by a link, goes to its workspace or the link's return path instead",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "auth-routing.spec.ts", title: "admin bypasses sign-in and sign-up on direct and client navigation" },
      { spec: "auth-routing.spec.ts", title: "customer bypasses sign-in and sign-up on direct and client navigation" },
      {
        spec: "auth-redirect.spec.ts",
        title: "returning after sign-in › a signed-in visitor who follows a sign-in link goes straight to its return path",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "password-reset",
    outcome:
      "A user asks for a reset, opens the emailed link, sets a new password and signs in with it, keeping the address and the return path from sign-in to the end, while the old password and the user's other sessions stop working and an email says the password changed",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-journeys.spec.ts",
        title:
          "signing in again › keeps a wrong password on the page as one short message, and the reset beside the password keeps the address and the return path all the way back",
      },
      {
        spec: "auth.spec.ts",
        title:
          "sign-up with an address that is taken › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "password-reset-invalid-token",
    outcome: "A reset link without a token, or with a used or expired one, changes no password and offers a new link",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title: "the password reset › reset-password page without token shows invalid link state",
      },
      { spec: "auth.spec.ts", title: "the password reset › a used or an expired reset link changes no password and offers a new link" },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "password-reset-unknown-address",
    outcome: "Asking to reset the password of an address without an account sends no email and answers as for any other address",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title:
          "the password reset › asking to reset the password of an address without an account sends no email and answers as for an account",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-in-with-github",
    outcome: "A visitor signs in with GitHub and lands in /app with an account for the GitHub address",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title:
          "GitHub as a connected account › signs a visitor in with GitHub and keeps it as the only way in until the account sets a password",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "sign-in-with-google",
    outcome: "A visitor signs in with Google and lands in /app with an account for the Google address",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title: "sign-in with GitHub or Google › signs a visitor in with Google and lands in /app with an account for the Google address",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "two-factor-sign-in",
    outcome:
      "An account with two-factor authentication is sent to /auth/two-factor after its password and gets a session only with a valid code",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title:
          "two-factor authentication of an account › turns on two-factor authentication with a code from the setup key, shows the backup codes to save, signs out every other device and asks for a code at the next sign-in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "two-factor-backup-code",
    outcome: "A backup code signs the account in once and is refused the second time, and new backup codes replace every old one",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "two-factor authentication of an account › creates new backup codes, which replace every old one",
      },
      {
        spec: "account-security.spec.ts",
        title: "two-factor authentication of an account › signs in once with each backup code",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "staff-two-factor-required",
    outcome:
      "Staff without two-factor authentication, admins and editors alike, never reach the console: its pages send them to the two-factor step, which says why and, for an account without a password, says to set one first, and its server functions and Better Auth's admin endpoints refuse them",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-settings.spec.ts",
        title:
          "admin security settings › a new admin is sent from the console to the two-factor step, turns it on with a code, lands on the page they opened without a reload, and is sent back after turning it off",
      },
      {
        spec: "admin-editor.spec.ts",
        title:
          "an editor turns on two-factor authentication before the console opens, works on the courses, the newsletter and the blog, and the other admin pages and their data stay closed",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "two-factor-social-sign-in",
    outcome:
      "An account with two-factor authentication, staff included, that signs in with GitHub or Google gets no session until it enters a code from its authenticator app, and then lands where it was going",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title:
          "sign-in with GitHub or Google › an admin with two-factor authentication who signs in with GitHub gets no session until the code from the authenticator app",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "external-return-path",
    outcome: "A return path or callback URL that leaves the site is ignored",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "auth-redirect.spec.ts", title: "returning after sign-in › a return path that leaves the site is ignored" },
      {
        spec: "auth.spec.ts",
        title: "the verify page › localized verification errors preserve the locale and ignore an untrusted callback URL",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "verification-marker",
    outcome: "The verification page's success marker does not sign in a signed-out visitor",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "auth.spec.ts", title: "the verify page › a verification success marker cannot authenticate a signed-out visitor" }],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "workspace-guard",
    outcome: "A signed-out visitor who opens /app, /admin or the sign-in callback, with or without a locale prefix, is sent to sign-in",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "auth-routing.spec.ts", title: "auth routing › unauthenticated /admin redirects to sign-in" },
      {
        spec: "auth-routing.spec.ts",
        title: "auth routing › unauthenticated /en/admin redirects to sign-in (default locale drops /en prefix)",
      },
      { spec: "auth-routing.spec.ts", title: "auth routing › unauthenticated /app redirects to sign-in" },
      { spec: "auth-routing.spec.ts", title: "auth routing › unauthenticated localized /pl/app redirects to localized sign-in" },
      { spec: "auth-routing.spec.ts", title: "auth routing › auth callback without session redirects to sign-in" },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "sign-out-during-session-read",
    outcome: "A visitor who signs out while the page reads the session stays signed out when the answer of before arrives",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-routing.spec.ts",
        title: "signing out while the session is being read keeps the visitor signed out once the answer arrives",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "customer-kept-out-of-admin",
    outcome: "A customer who opens /admin or an admin page lands on /app",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "workspaces.spec.ts", title: "customer can sign in and load the permitted workspace" },
      {
        spec: "course-videos.spec.ts",
        title: "lesson videos › a customer cannot open the course admin or stream a video without a signed path",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "account-switch-clears-data",
    outcome:
      "After another account signs in, no page shows the previous account's licence or email: a sign-in in the same tab or after signing out clears it at once, one in another tab at the first navigation once the cached session is stale",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title:
          "cached data when the account changes › a client navigation once the cached session is stale after another account signs in shows that account's licence, not the previous one's",
      },
      {
        spec: "license.spec.ts",
        title:
          "cached data when the account changes › signing out and signing in as another account leaves none of the first account's data",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "ended-session-recheck",
    outcome:
      "After the session ended elsewhere, the first server function that refuses it or a client navigation once the cached session is stale leads to sign-in and shows none of the account's data",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-routing.spec.ts",
        title: "a client navigation once the cached session is stale rechecks an ended session despite cached workspace data",
      },
      {
        spec: "admin-navigation.spec.ts",
        title: "an admin whose session ended elsewhere is sent to sign-in by the first server function that refuses it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "auth-rate-limit",
    outcome: "A sensitive request (sign-up, reset request, verification email, two-factor code) over the limit for one address is refused",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-limits.spec.ts",
        title: "auth limits › a sign-up, reset request, verification email or two-factor code over the limit for one address is refused",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "email-recipient-limit",
    outcome:
      "A verification, reset or newsletter email over the hourly limit for one recipient is skipped, with the answer an address without an account gets",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth-limits.spec.ts",
        title: "auth limits › a reset email over the hourly limit for one recipient is skipped with the answer any address gets",
      },
      {
        spec: "auth-limits.spec.ts",
        title: "auth limits › a newsletter email over the hourly limit for one recipient is skipped with the answer any address gets",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "cross-origin-auth",
    outcome: "A sign-in or sign-out request from another origin is refused",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "auth-limits.spec.ts", title: "auth limits › a sign-in or a sign-out from another origin is refused" }],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "localized-verification",
    outcome: "A verification link opened under /pl-PL lands the new account on /pl-PL/app",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "auth.spec.ts", title: "the verify page › verification redirects a new account to its localized app" }],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "localized-auth-email",
    outcome: "A visitor who signs up on /pl-PL receives the verification email in Polish, with a link back under /pl-PL",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title:
          "the sign-up page › a visitor who signs up on /pl-PL receives the verification email in Polish, with a link back under /pl-PL",
      },
    ],
  },
] as const satisfies readonly E2e["flow"][]
