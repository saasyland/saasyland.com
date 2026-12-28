import { screen, within } from "@testing-library/react"
import { createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLES } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { present } from "~/src/lib/testing/lib/present"

import {
  CREDENTIAL_ACCOUNT,
  GITHUB_ACCOUNT,
  GOOGLE_ACCOUNT,
  renderSettings,
} from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { AccountSummary } from "~/src/presentation/components/custom/settings/account-summary"

import authSecurityMessages from "~/messages/en-US/auth.security.json"
import commonMessages from "~/messages/en-US/common.json"
import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import { ROUTES } from "~/src/routes"

const labels = settingsMessages.account

const rowOf = (title: string): HTMLElement => {
  const row = present(screen.getByRole("heading", { level: 3, name: title }).closest<HTMLElement>("[data-slot=field]"))

  return row
}

describe("account summary", () => {
  it("shows the name, the address as verified and a link to Profile", () => {
    const session = createAuthSessionFixture()
    renderSettings({ session, ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} /> })
    const holder = rowOf(labels.holder.title)

    expect(holder).toHaveAttribute("data-orientation", "responsive")
    expect(within(holder).getByText(session.user.name)).toBeVisible()
    expect(within(holder).getByText(session.user.email)).toBeVisible()
    expect(within(holder).getByText(authSecurityMessages.email.verified)).toBeVisible()
    expect(within(holder).getByRole("link", { name: labels.holder.edit })).toHaveAttribute("href", ROUTES.APP.SETTINGS.INDEX)
  })

  it("marks an address that is not verified", () => {
    renderSettings({ session: createAuthSessionFixture({ emailVerified: false }), ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} /> })

    expect(within(rowOf(labels.holder.title)).getByText(authSecurityMessages.email.unverified)).toBeVisible()
  })

  it("lists every resource an admin's role grants, with its actions as code", () => {
    renderSettings({
      path: ROUTES.ADMIN.SETTINGS,
      session: createAuthSessionFixture({ role: AUTH.ROLE.ADMIN, twoFactorEnabled: false }),
      ui: <AccountSummary to={ROUTES.ADMIN.SETTINGS} />,
    })
    const role = rowOf(labels.role.title)
    const permissions = rowOf(labels.permissions.title)
    const statements = Object.entries(ROLES[AUTH.ROLE.ADMIN].statements)

    expect(within(role).getByText(labels.roles.admin)).toBeVisible()
    expect(within(role).getByText(AUTH.ROLE.ADMIN, { selector: "code" })).toBeVisible()
    expect(within(permissions).getAllByRole("listitem")).toHaveLength(statements.length)

    for (const [resource, actions] of statements) {
      const item = within(permissions).getByText(resource, { selector: "li > code:first-child" }).closest("li")

      expect([...present(item?.querySelectorAll("code"))].map((code) => code.textContent)).toStrictEqual([resource, ...actions])
    }

    expect(within(permissions).queryByText(labels.permissions.none)).not.toBeInTheDocument()
  })

  it("lists only what an editor's role grants", () => {
    renderSettings({
      session: createAuthSessionFixture({ role: AUTH.ROLE.EDITOR, twoFactorEnabled: false }),
      ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} />,
    })

    expect(within(rowOf(labels.role.title)).getByText(labels.roles.editor)).toBeVisible()
    expect(within(rowOf(labels.permissions.title)).getAllByRole("listitem")).toHaveLength(
      Object.keys(ROLES[AUTH.ROLE.EDITOR].statements).length,
    )
  })

  it("says a customer's role opens no console permissions", () => {
    renderSettings({ ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} /> })
    const permissions = rowOf(labels.permissions.title)

    expect(within(rowOf(labels.role.title)).getByText(labels.roles.customer)).toBeVisible()
    expect(within(permissions).getByText(labels.permissions.none)).toBeVisible()
    expect(within(permissions).queryByRole("list")).not.toBeInTheDocument()
  })

  it("treats a role the site does not define as a customer", () => {
    const session = createAuthSessionFixture()
    renderSettings({
      session: { ...session, user: { ...session.user, role: "owner" } },
      ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} />,
    })

    expect(within(rowOf(labels.role.title)).getByText(AUTH.ROLE.CUSTOMER, { selector: "code" })).toBeVisible()
    expect(within(rowOf(labels.permissions.title)).getByText(labels.permissions.none)).toBeVisible()
  })

  it("names each connected sign-in method and links to Connected accounts", () => {
    renderSettings({
      accounts: [CREDENTIAL_ACCOUNT, GOOGLE_ACCOUNT, GITHUB_ACCOUNT],
      ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} />,
    })
    const methods = rowOf(labels.methods.title)

    expect(within(methods).getByText(`${labels.methods.credential}, GitHub, and Google`)).toBeVisible()
    expect(within(methods).getByRole("link", { name: labels.methods.manage })).toHaveAttribute(
      "href",
      `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.CONNECTED_ACCOUNTS}`,
    )
  })

  it("shows when the account was created, in the date and time format of the site", () => {
    const session = createAuthSessionFixture()
    renderSettings({ session, ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} /> })
    const t = createTranslator({
      formats: I18N.FORMATS,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      messages: commonMessages,
      timeZone: I18N.DEFAULT_TIMEZONE,
    })
    const created = within(rowOf(labels.created.title)).getByText(t("dateTime", { value: session.user.createdAt }))

    expect(created).toHaveAttribute("dateTime", session.user.createdAt.toISOString())
  })

  it("renders nothing once the session is gone", () => {
    const { container } = renderSettings({ session: null, ui: <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} /> })

    expect(container).toBeEmptyDOMElement()
  })
})
