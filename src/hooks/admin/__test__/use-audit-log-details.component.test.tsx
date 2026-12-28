import type { ReactNode } from "react"

import { renderHook } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"

import { useAuditLogDetails } from "~/src/hooks/admin/use-audit-log-details"

const UNKNOWN_ROLE = "owner"

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <IntlProvider
    formats={I18N.FORMATS}
    locale={I18N.SUPPORTED_LOCALE.EN_US}
    messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
    timeZone={I18N.DEFAULT_TIMEZONE}
  >
    {children}
  </IntlProvider>
)

const details = () => renderHook(() => useAuditLogDetails(), { wrapper }).result.current

describe(useAuditLogDetails, () => {
  it("gives a ban its reason and its end date", () => {
    const entry = { action: AUDIT_LOG.ACTION.BAN, banExpiresAt: new Date("2026-03-04T12:00:00Z"), banReason: "Spam", role: null }

    expect(details()(entry)).toStrictEqual(["Spam", "Until Mar 4, 2026"])
  })

  it("says when a ban has no reason and no end date", () => {
    expect(details()({ action: AUDIT_LOG.ACTION.BAN, banExpiresAt: null, banReason: null, role: null })).toStrictEqual([
      "No reason given",
      "No end date",
    ])
  })

  it("names a new role by its label, or by its code when the app has no such role", () => {
    const text = details()

    expect(text({ action: AUDIT_LOG.ACTION.SET_ROLE, banExpiresAt: null, banReason: null, role: AUTH.ROLE.EDITOR })).toStrictEqual([
      "New role: Editor",
    ])
    expect(text({ action: AUDIT_LOG.ACTION.SET_ROLE, banExpiresAt: null, banReason: null, role: UNKNOWN_ROLE })).toStrictEqual([
      `New role: ${UNKNOWN_ROLE}`,
    ])
  })

  it("has no details for an action that carries neither a ban nor a role", () => {
    expect(details()({ action: AUDIT_LOG.ACTION.UNBAN, banExpiresAt: null, banReason: null, role: null })).toStrictEqual([])
  })
})
