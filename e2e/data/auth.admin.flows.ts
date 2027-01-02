import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const AUTH_ADMIN_FLOWS = [
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-user-table",
    outcome:
      "The admin sorts the user table by name in both directions, selects and clears a range of rows by holding Shift with a click or Space, and selects every row on the page",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-users.spec.ts", title: "admin sorts the user table by name in both directions" },
      { spec: "admin-users.spec.ts", title: "admin selects a range of users with Shift and then every row" },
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
      {
        spec: "admin-users.spec.ts",
        title:
          "a new user's profile opens without a request for the list the admin leaves, and the list shows the user when the admin goes back",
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
    feature: FLOW_FEATURE.SECURITY,
    id: "server-functions-refused",
    outcome:
      "A signed-out visitor is refused by every server function that needs an account, and a customer by every one that needs a permission, whichever page calls it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "server-function-permissions.spec.ts",
        title:
          "a signed-out visitor is refused by every server function that needs an account, and a customer by every one that needs a permission",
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
        spec: "admin-user-permissions.spec.ts",
        title: "a customer and a signed-out visitor are refused the user list, a user's profile and adding a user, and nothing changes",
      },
      {
        spec: "admin-user-permissions.spec.ts",
        title:
          "a customer and a signed-out visitor are refused editing a user, changing their role, banning, unbanning and resetting their password, and nothing changes",
      },
      {
        spec: "admin-user-permissions.spec.ts",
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
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-users-tables-address",
    outcome:
      "Each table of users, invitations and audit log entries that is filtered, sorted and on its second page shows the same rows after a reload, from a link opened in a browser without the saved layout and with the back button",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-users.spec.ts", title: "the users table keeps its filter, sorting and page in the address" },
      { spec: "admin-invitations.spec.ts", title: "the invitations table keeps its filter, sorting and page in the address" },
      { spec: "admin-audit-log.spec.ts", title: "the audit log keeps its filter, sorting and page in the address" },
    ],
  },
] as const satisfies readonly E2e["flow"][]
