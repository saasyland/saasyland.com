import { FLOW_FEATURE, FLOW_STATUS, type Flow } from "~/e2e/data/flows"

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
        title: "auth › a new account waits on the verify page without a session, and its link confirms the address and signs it in",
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
        title: "auth › a confirmation link opened on another device reaches the app that waits for it within seconds",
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
        title: "auth › a new account waits on the verify page without a session, and its link confirms the address and signs it in",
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
      { spec: "auth.spec.ts", title: "auth › verify-email page with an invalid token offers sign-in and resend recovery" },
      { spec: "auth.spec.ts", title: "auth › localized verification errors preserve the locale and ignore an untrusted callback URL" },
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
        title: "auth › repeating signup for an unconfirmed email sends another link to the inbox and resend still works",
      },
      {
        spec: "auth.spec.ts",
        title:
          "auth › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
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
          "auth › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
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
          "auth › a later sign-up for an address nobody has confirmed sets its password only through its own link, so the earlier password stops working and the link signs the later one in",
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
      { spec: "auth.spec.ts", title: "auth › sign-up page shows its own headline and ticks off the password length as the visitor types" },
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
          "form validation timing › text typed before the sign-up form loads is kept, Enter sends nothing until it has loaded, a field left early is checked, and the form sends what was typed",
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
          "auth › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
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
        title: "a workspace link pressed after hovering it, which already found the ended session, still says the session ended",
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
          "the header's account link › leads a signed-in admin from Your account, pressed before any script runs, to the admin console",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link › leads a signed-in customer from Your account, pressed while the session is still loading, to the workspace",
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
          "the header's account link › asks for no session after sign-out, though the browser keeps the last sign-in method, and asks once while signed in",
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
          "the header's account link › turns Your account back to Sign in once the check finds that the session behind the cookie has ended, laid out as for any signed-out visitor, and asks no more after",
      },
      {
        spec: "header-session.spec.ts",
        title:
          "the header's account link › leads a visitor whose session has ended from Your account, pressed before any script runs, to the sign-in form, which clears the cookie",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "workspace-wordmark-home",
    outcome: "The wordmark in the admin console and in the customer workspace opens the home page, in the visitor's language",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "workspaces.spec.ts", title: "the wordmark takes admin from the workspace to the home page, in English and in Polish" },
      { spec: "workspaces.spec.ts", title: "the wordmark takes customer from the workspace to the home page, in English and in Polish" },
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
          "auth › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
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
          "auth › sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in",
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
        title: "auth › reset-password page without token shows invalid link state",
      },
      { spec: "auth.spec.ts", title: "auth › a used or an expired reset link changes no password and offers a new link" },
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
        title: "auth › asking to reset the password of an address without an account sends no email and answers as for an account",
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
          "account security settings › signs a visitor in with GitHub and keeps it as the only way in until the account sets a password",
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
        title: "auth › signs a visitor in with Google and lands in /app with an account for the Google address",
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
          "account security settings › turns on two-factor authentication with a code from the setup key, shows the backup codes to save, signs out every other device and asks for a code at the next sign-in",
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
        title: "account security settings › creates new backup codes, which replace every old one",
      },
      {
        spec: "account-security.spec.ts",
        title: "account security settings › signs in once with each backup code",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "change-password",
    outcome:
      "A user changes their password in Settings with the current one: every other device is signed out, only the new password signs in, and an email says the password changed",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "account security settings › changes the password, which signs out every other device and sends an email",
      },
      { spec: "account-security.spec.ts", title: "account security settings › signs in with the new password only, once it is changed" },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "own-sessions",
    outcome:
      "Settings lists the account's devices by browser, system and country with this one first, signs out one other device, then every other device, each after a confirmation, and keeps this one signed in",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "account security settings › lists the account's devices by browser, system and country, this one first",
      },
      {
        spec: "account-security.spec.ts",
        title: "account security settings › signs out one other device and leaves the rest signed in",
      },
      {
        spec: "account-security.spec.ts",
        title: "account security settings › signs out every other device and keeps this one signed in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "two-factor-settings",
    outcome:
      "A user turns on two-factor authentication with their password, a QR setup key and a code, which signs out their other devices, saves backup codes shown once, replaces them, and turns it off with their password, after which signing in asks for no code",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title:
          "account security settings › turns on two-factor authentication with a code from the setup key, shows the backup codes to save, signs out every other device and asks for a code at the next sign-in",
      },
      {
        spec: "account-security.spec.ts",
        title: "account security settings › creates new backup codes, which replace every old one",
      },
      {
        spec: "account-security.spec.ts",
        title: "account security settings › turns off two-factor authentication, after which the password alone signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "connected-accounts",
    outcome:
      "A user connects GitHub from Settings and disconnects it after a confirmation, an account that signs in only with GitHub cannot disconnect it and is told to set a password, and once it sets one it can disconnect GitHub and sign in with the password",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "account security settings › connects GitHub from Settings and disconnects it after a confirmation",
      },
      {
        spec: "account-security.spec.ts",
        title:
          "account security settings › signs a visitor in with GitHub and keeps it as the only way in until the account sets a password",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "change-name",
    outcome: "A user changes their name in Settings, and the sidebar shows the new name at once and after a reload",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "account security settings › changes the account's name, which the sidebar shows at once and keeps after a reload",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "change-email",
    outcome: "A user changes their email address, confirms the change from the old address and verifies the new one",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "account security settings › changes the email: the old address confirms the change and the new address verifies it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "delete-account",
    outcome:
      "A user asks to delete their account with their password, confirms it on the page the emailed link opens, and is signed out, after which the address no longer signs in",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "account security settings › deletes the account through the emailed link, after which its address no longer signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "display-time-zone",
    outcome: "A saved time zone moves every time shown in /app and names the zone, and Detect from this browser picks the browser's zone",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "license.spec.ts", title: "display preferences › a saved time zone moves every time in the app and names the zone" }],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "app-overview",
    outcome: "/app opens on the overview with the signed-in account's email, and Settings opens from the app navigation",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "workspaces.spec.ts", title: "customer can sign in and load the permitted workspace" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-user-table",
    outcome:
      "The admin sorts the user table by name in both directions, selects and clears a range of rows by holding Shift with a click or Space, and selects every row on the page",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-users.spec.ts", title: "admin sorts the user table by name, selects a range of rows with Shift and then every row" },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-user-search",
    outcome:
      "The admin finds users by name or email and filters them by role and status on the server, sees the filtered empty state and clears the search and filters from it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "the admin finds users by name or email and filters them by role and status on the server",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-invitations-grid",
    outcome:
      "/admin/users/invitations searches the open invitations by email, filters them by role, and keeps a hidden column after a reload until the layout is reset",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-invitations.spec.ts",
        title: "the admin searches the open invitations, filters them by role, hides a column and keeps the layout after a reload",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-user-layout",
    outcome:
      "/admin/users/all hides and shows its columns from the Columns menu and a column's menu, keeps that layout after a reload with the user column pinned, and puts the defaults back on reset",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-users.spec.ts", title: "the admin hides and shows the users' columns, keeps the layout after a reload and resets it" },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-create-user",
    outcome: "The admin adds a user with a name, an email and a password and lands on the new profile, where the role is Customer",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "admin adds a user, renames them and makes them an admin, who opens the console once two-factor authentication is on",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-rename-user",
    outcome: "The admin renames a user, and the profile shows the new name",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "admin adds a user, renames them and makes them an admin, who opens the console once two-factor authentication is on",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-set-role",
    outcome:
      "The admin makes a customer an admin, the profile shows the role, Impersonate is no longer offered for them, and the new admin opens the console once two-factor authentication is on",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "admin adds a user, renames them and makes them an admin, who opens the console once two-factor authentication is on",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-impersonate",
    outcome:
      "The admin impersonates a customer, sees /app as them under the impersonation banner after a reload, and Stop impersonating returns to the profile",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-users.spec.ts", title: "admin impersonates a customer and stops impersonating" },
      {
        spec: "admin-users.spec.ts",
        title: "stopping an impersonation waits for the session read in flight, and the admin stays signed in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-revoke-all-sessions",
    outcome: "Revoking all of a user's sessions signs that user out in their own browser",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "a user the admin adds verifies their email, signs in and is signed out when the admin revokes every session",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-revoke-one-session",
    outcome: "Revoking one of a user's sessions signs out that browser and keeps the others",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "admin-users.spec.ts", title: "revoking one of a user's sessions signs out that browser and keeps the others" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-ban-user",
    outcome: "Banning a user ends their sessions and refuses their sign-in, and unbanning lets them sign in again",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "banning a user ends their sessions and refuses their sign-in, and unbanning lets them sign in again",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-set-password",
    outcome:
      "The admin sets a new password for a user, which signs the user out on every device and emails them that the password changed, and only the new password signs them in",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title:
          "the admin sets a new password for a user, which signs them out everywhere and emails them, and only the new password signs them in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-delete-user",
    outcome: "Deleting a user removes them from the table, and their address can no longer sign in",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "admin-users.spec.ts", title: "deleting a user removes them from the table, and their address can no longer sign in" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-dashboard-activity",
    outcome:
      "The dashboard's recent activity lists a ban the admin just made, with the action, the account, the admin and when, and leads to the audit log",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-dashboard.spec.ts",
        title:
          "the dashboard's recent activity lists a ban the admin just made, with the account and the admin, and leads to the audit log",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-dashboard-phone",
    outcome: "On a 360 px phone the dashboard stacks its figures, charts and panels inside the window, and nothing scrolls sideways",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-dashboard.spec.ts",
        title: "on a 360 px phone › the dashboard stacks its figures, charts and panels inside the window without scrolling sideways",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-dashboard-source-unavailable",
    outcome: "A dashboard figure, chart or panel whose source fails shows that it is unavailable while the rest of the dashboard renders",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-dashboard.spec.ts",
        title:
          "a dashboard figure whose source fails says it is unavailable, and the other figures and the panels still show, on a load and a change of period",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-dashboard-users",
    outcome: "The dashboard counts the new accounts of the period and lists the newest accounts, each linked to its profile",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-dashboard.spec.ts",
        title: "the dashboard counts the new accounts of the period and links the newest to their profiles",
      },
      {
        spec: "admin-users.spec.ts",
        title:
          "a browser whose clock and time zone are not the server's › hydrates the dashboard and a user's sessions as the server printed them",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-only-working-screens",
    outcome: "The admin menu and the command palette list only working screens, and the removed demo screens answer 404",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-dashboard.spec.ts", title: "the admin menu and the command palette list only working screens" },
      { spec: "admin-dashboard.spec.ts", title: "/admin/landing-page is gone and answers 404 to an admin" },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-instant-navigation",
    outcome:
      "An admin opens a console page they hovered, or one they opened before, without waiting for the server: while the cached session is fresh the click needs no session check and no server function, and once the console is idle after the first movement of the pointer a click on any console page loads no script",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-navigation.spec.ts",
        title: "an admin opens every console page again without a request, so returning to a page waits for nothing",
      },
      {
        spec: "admin-navigation.spec.ts",
        title: "hovering a console entry loads its page, so the click opens it while every server function is held",
      },
      {
        spec: "admin-navigation.spec.ts",
        title:
          "a pointer that moves on the console loads the code and messages of its pages once it is idle, so a click on one loads no script",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-scroll-on-navigation",
    outcome:
      "An admin who scrolled a console page and opens another from the sidebar sees it from the top of the scroller, and Back returns to the offset they left",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-navigation.spec.ts",
        title: "a console link opens its page at the top of the scroller, and Back returns to the offset the admin left",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-command-palette",
    outcome:
      "The admin opens the command palette with ⌘K or Ctrl+K, finds a user by email and an order by its ID on the server, opens each with the pointer or the keyboard, and finds the last one under Recent",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-command-palette.spec.ts",
        title: "an administrator finds a user by email and an order by its ID from the command palette and opens each",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "workspace-command-palette",
    outcome:
      "A customer opens the workspace's command palette with ⌘K or Ctrl+K, finds a page, a course and a settings section and opens the section, and copies the licence key once the account has one",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-navigation.spec.ts",
        title: "⌘K in the workspace finds a page, a course and a settings section, and copies the licence key",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "keyboard-shortcuts",
    outcome:
      "Pressing ? outside a text field lists the keyboard shortcuts in the workspace and in the console, and the workspace's sidebar opens the same list",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-navigation.spec.ts",
        title: "? lists the keyboard shortcuts in the workspace and in the console, and the sidebar opens the same list",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "workspace-phone-navigation",
    outcome:
      "On a 360 px phone the workspace keeps Overview, Courses, Licence and Billing in a bar under the page in English, German and Polish, the bar never covers the page, and its links work before the scripts run",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-navigation.spec.ts",
        title: "on a 360 px phone › the workspace keeps its four main pages in a bar under the page, inside the window, in en-US",
      },
      {
        spec: "workspace-navigation.spec.ts",
        title: "on a 360 px phone › the workspace keeps its four main pages in a bar under the page, inside the window, in de-DE",
      },
      {
        spec: "workspace-navigation.spec.ts",
        title: "on a 360 px phone › the workspace keeps its four main pages in a bar under the page, inside the window, in pl-PL",
      },
      { spec: "workspace-navigation.spec.ts", title: "on a 360 px phone › the bar works before the workspace's scripts run" },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-dashboard-refused",
    outcome: "A customer who opens /admin is sent to the workspace and sees none of the dashboard's figures",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "admin-dashboard.spec.ts", title: "a customer is sent to the workspace and never sees the dashboard's figures" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-missing-user",
    outcome: "An admin who opens a user that does not exist gets a 404 with the not-found page, titled as one and kept out of search",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "admin-users.spec.ts", title: "a user who does not exist answers 404 with the not-found page and its title" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-audit-log",
    outcome:
      "Creating, banning, unbanning, impersonating, changing the role of and deleting an account each add an entry to the audit log that names the admin, and the log filters by action",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-audit-log.spec.ts",
        title:
          "the audit log names the admin who created, banned, unbanned, impersonated, promoted and deleted an account, and filters by action",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-audit-log-refused",
    outcome:
      "A customer and a signed-out visitor are refused the audit log's server function, and a customer who opens the page lands in the workspace",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-audit-log.spec.ts",
        title: "a customer and a signed-out visitor are refused the audit log, and the page sends a customer to the workspace",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-editor-role",
    outcome:
      "An editor sees only the dashboard, courses, newsletter, blog and settings in the console, the other admin pages send them back to the dashboard, and their server functions refuse the editor",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-editor.spec.ts",
        title:
          "an editor turns on two-factor authentication before the console opens, works on the courses, the newsletter and the blog, and the other admin pages and their data stay closed",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-users-refused",
    outcome:
      "A customer and a signed-out visitor are refused by every user-management server function (list, read, create, update, role, ban, unban, password, impersonate, sessions, delete), and nothing changes",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "a customer and a signed-out visitor are refused the user list, a user's profile and adding a user, and nothing changes",
      },
      {
        spec: "admin-users.spec.ts",
        title:
          "a customer and a signed-out visitor are refused editing a user, changing their role, banning, unbanning and resetting their password, and nothing changes",
      },
      {
        spec: "admin-users.spec.ts",
        title:
          "a customer and a signed-out visitor are refused impersonating a user, revoking their sessions and deleting them, and nothing changes",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "admin-change-password",
    outcome: "An admin changes their password in Settings with the current one, and only the new password signs them in",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-settings.spec.ts",
        title: "admin security settings › an admin changes their password with the current one, and only the new password signs them in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "admin-two-factor-enrol",
    outcome:
      "An admin without two-factor authentication is sent from the console to the two-factor step at /auth/two-factor-setup, which says why, turns it on there with their password and a code from an authenticator whose field has focus, saves the backup codes and lands on the console page they opened, with a toast and without a reload",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-settings.spec.ts",
        title:
          "admin security settings › a new admin is sent from the console to the two-factor step, turns it on with a code, lands on the page they opened without a reload, and is sent back after turning it off",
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
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "staff-workspace-links",
    outcome:
      "A member of staff moves between the two workspaces: the admin console's user menu opens the customer workspace, whose sidebar shows Admin console back to /admin, an entry a customer never sees",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "workspaces.spec.ts", title: "admin can sign in and load the permitted workspace" },
      { spec: "workspaces.spec.ts", title: "customer can sign in and load the permitted workspace" },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "admin-two-factor-disable",
    outcome:
      "An admin turns two-factor authentication off with their password, after which signing in asks for no code and the console sends them back to the two-factor step",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-settings.spec.ts",
        title:
          "admin security settings › a new admin is sent from the console to the two-factor step, turns it on with a code, lands on the page they opened without a reload, and is sent back after turning it off",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "admin-own-sessions",
    outcome: "An admin signs out one of their other sessions, or all of them, from Settings, and those browsers are signed out",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-settings.spec.ts",
        title: "admin security settings › an admin signs out one other device, then every other device, and stays signed in here",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "admin-business-profile",
    outcome:
      "The admin saves the business name, support email and postal address, finds them after a reload, and uploads, replaces and, after a confirmation, removes the business logo, which the site serves from its own path",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-settings.spec.ts",
        title: "admin business settings › the admin saves the business profile, and uploads, replaces and removes its logo",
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
          "auth › an admin with two-factor authentication who signs in with GitHub gets no session until the code from the authenticator app",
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
      { spec: "auth.spec.ts", title: "auth › localized verification errors preserve the locale and ignore an untrusted callback URL" },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "verification-marker",
    outcome: "The verification page's success marker does not sign in a signed-out visitor",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "auth.spec.ts", title: "auth › a verification success marker cannot authenticate a signed-out visitor" }],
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
    tests: [{ spec: "auth.spec.ts", title: "auth › verification redirects a new account to its localized app" }],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "localized-auth-email",
    outcome: "A visitor who signs up on /pl-PL receives the verification email in Polish, with a link back under /pl-PL",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "auth.spec.ts",
        title: "auth › a visitor who signs up on /pl-PL receives the verification email in Polish, with a link back under /pl-PL",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "localized-workspace",
    outcome: "/pl-PL/app shows the workspace navigation, the settings and the licence in Polish",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "workspaces.spec.ts", title: "customer can sign in and load the permitted workspace" },
      { spec: "license.spec.ts", title: "customer opens the licence from the app navigation in English and Polish" },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "workspace-navigation-order",
    outcome: "The workspace sidebar lists Overview, Courses, Licence, Billing and Settings in that order",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-overview.spec.ts",
        title: "workspace overview › lists the workspace in the order Overview, Courses, Licence, Billing, Settings",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "workspace-small-phone",
    outcome: "The overview and the licence page of a licence holder fit a 360 px window in every locale without scrolling sideways",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "workspace-overview.spec.ts", title: "workspace overview › the overview and the licence page fit a small phone in en-US" },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "settings-sections-order",
    outcome:
      "/app/settings lists Profile, Preferences, Security, Sessions, Connected accounts and Account, and /admin/settings adds Business before Account for a role that manages the settings",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › the workspace lists Profile, Preferences, Security, Sessions, Connected accounts and Account",
      },
      { spec: "settings-sections.spec.ts", title: "settings sections › the console lists Business before Account for an admin" },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "settings-section-addresses",
    outcome:
      "Each settings section opens at its own ?tab= address, Profile at the page's own address, and Back and Forward move between the sections a visitor opened",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › each section opens at its own address, and Back and Forward move between them",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "account-summary-customer",
    outcome:
      "A customer's Account section names their address, their role and its code, says the role opens no console permissions, lists their sign-in methods, leads to Connected accounts and ends with the account's deletion",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "settings-sections.spec.ts",
        title:
          "settings sections › a customer's Account section says the role opens no console permissions and leads to Connected accounts",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "account-summary-admin",
    outcome:
      "An admin's Account section in /admin/settings lists every resource the admin role grants with its actions, read from the role itself, and offers no deletion",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › an admin's Account section lists every resource the admin role grants, and offers no deletion",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "settings-small-phone",
    outcome:
      "Every section of /app/settings and /admin/settings fits a 360 px window in English, German and Polish without scrolling sideways, its card inside its column and every entry of its menu whole, on rows that wrap",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › every settings section at /app/settings and its whole menu fit a 360 px phone in en-US",
      },
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › every settings section at /app/settings and its whole menu fit a 360 px phone in de-DE",
      },
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › every settings section at /app/settings and its whole menu fit a 360 px phone in pl-PL",
      },
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › every settings section at /admin/settings and its whole menu fit a 360 px phone in en-US",
      },
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › every settings section at /admin/settings and its whole menu fit a 360 px phone in de-DE",
      },
      {
        spec: "settings-sections.spec.ts",
        title: "settings sections › every settings section at /admin/settings and its whole menu fit a 360 px phone in pl-PL",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_SETTINGS,
    id: "admin-business-profile-unsaved-changes",
    outcome:
      "Leaving the business profile with changes that are not saved asks first: Keep editing stays with the changes, Discard changes leaves them",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-unsaved-changes.spec.ts",
        title: "the business profile asks before unsaved changes are lost, and leaves when the admin discards them",
      },
    ],
  },
] as const satisfies readonly Flow[]
