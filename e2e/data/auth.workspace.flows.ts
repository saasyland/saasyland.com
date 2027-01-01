import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const AUTH_WORKSPACE_FLOWS = [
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
    id: "change-password",
    outcome:
      "A user changes their password in Settings with the current one: every other device is signed out, only the new password signs in, and an email says the password changed",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "account-security.spec.ts",
        title: "the password of an account › changes the password, which signs out every other device and sends an email",
      },
      { spec: "account-security.spec.ts", title: "the password of an account › signs in with the new password only, once it is changed" },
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
        title: "the devices of an account › lists the account's devices by browser, system and country, this one first",
      },
      {
        spec: "account-security.spec.ts",
        title: "the devices of an account › signs out one other device and leaves the rest signed in",
      },
      {
        spec: "account-security.spec.ts",
        title: "the devices of an account › signs out every other device and keeps this one signed in",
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
          "two-factor authentication of an account › turns on two-factor authentication with a code from the setup key, shows the backup codes to save, signs out every other device and asks for a code at the next sign-in",
      },
      {
        spec: "account-security.spec.ts",
        title: "two-factor authentication of an account › creates new backup codes, which replace every old one",
      },
      {
        spec: "account-security.spec.ts",
        title: "two-factor authentication of an account › turns off two-factor authentication, after which the password alone signs in",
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
        title: "GitHub as a connected account › connects GitHub from Settings and disconnects it after a confirmation",
      },
      {
        spec: "account-security.spec.ts",
        title:
          "GitHub as a connected account › signs a visitor in with GitHub and keeps it as the only way in until the account sets a password",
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
        title: "the profile of an account › changes the account's name, which the sidebar shows at once and keeps after a reload",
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
        title: "the profile of an account › changes the email: the old address confirms the change and the new address verifies it",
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
        title: "the profile of an account › deletes the account through the emailed link, after which its address no longer signs in",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ACCOUNT,
    id: "delete-account-admin",
    outcome:
      "An admin finds no deletion in the Account section of /app/settings, in any language: it says that another admin can delete the account or change its role",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "settings-sections.spec.ts",
        title:
          "settings sections › an admin's Account section in the workspace offers no deletion and says who can delete the account, on a 360 px phone in every locale",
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
] as const satisfies readonly E2e["flow"][]
