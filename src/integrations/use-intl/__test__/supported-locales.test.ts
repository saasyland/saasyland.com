import { getRequest } from "@tanstack/react-start/server"
import { createTranslator } from "use-intl"
import { expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"
import { canonicalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import type changeEmailMessages from "~/messages/en-US/emails.change-email-confirmation-email.json"
import type resetPasswordMessages from "~/messages/en-US/emails.reset-password-email.json"
import type globalErrorMessages from "~/messages/en-US/errors.global.json"

const RECIPIENT = { name: "Ada Lovelace", newEmail: "ada@example.com" }

it.each(I18N.SUPPORTED_LOCALES)("uses %s consistently for documents, aliases and messages", async (locale) => {
  const path = localizePathname({ locale, pathname: "/refunds" })
  const alias = `/${new Intl.Locale(locale).language}/refunds`

  expect(canonicalizePathname(alias)).toBe(path)
  expect(resolveLocale(new Request(`https://example.com${alias}`)).redirect?.headers.get("location")).toBe(`https://example.com${path}`)

  vi.mocked(getRequest).mockReturnValue(new Request(`https://example.com${path}`))

  expect(getCurrentLocale()).toBe(locale)

  const errors = await loadNamespace<typeof globalErrorMessages>({ locale, namespace: "errors.global" })
  const reset = await loadNamespace<typeof resetPasswordMessages>({ locale, namespace: "emails.reset-password-email" })
  const change = await loadNamespace<typeof changeEmailMessages>({ locale, namespace: "emails.change-email-confirmation-email" })
  const englishReset = await loadNamespace<typeof resetPasswordMessages>({
    locale: I18N.DEFAULT_LOCALE,
    namespace: "emails.reset-password-email",
  })

  expect(errors.title.length).toBeGreaterThan(0)
  expect(createTranslator({ locale, messages: reset })("body", RECIPIENT)).toContain(RECIPIENT.name)
  expect(createTranslator({ locale, messages: change })("body", RECIPIENT)).toContain(RECIPIENT.newEmail)
  expect(reset.subject === englishReset.subject).toBe(locale === I18N.DEFAULT_LOCALE)
})
