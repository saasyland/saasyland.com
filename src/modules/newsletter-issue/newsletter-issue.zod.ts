import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { newsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.schema"

import { isFilled } from "~/src/lib/forms/localized-form"

const issueText = ({ maxLength, tooLong }: { readonly maxLength: number; readonly tooLong: string }) =>
  zod.partialRecord(fieldsZodSchemas.locale, zod.string().trim().max(maxLength, { error: tooLong }))

const issueTexts = zod
  .object({
    body: issueText({ maxLength: NEWSLETTER_ISSUE.LIMITS.bodyMaxLength, tooLong: "bodyTooLong" }),
    subject: issueText({ maxLength: NEWSLETTER_ISSUE.LIMITS.subjectMaxLength, tooLong: "subjectTooLong" }),
  } satisfies ColumnFields<typeof newsletterIssue>)
  .superRefine((texts, context) => {
    const missing = I18N.SUPPORTED_LOCALES.flatMap((locale) => {
      const empty = NEWSLETTER_ISSUE.TEXTS.filter((text) => !isFilled({ locale, value: texts[text] }))
      const isStarted = empty.length < NEWSLETTER_ISSUE.TEXTS.length || locale === I18N.DEFAULT_LOCALE

      return isStarted ? empty.map((text) => ({ locale, text })) : []
    })

    for (const { locale, text } of missing) {
      context.addIssue({
        code: "custom",
        message: locale === I18N.DEFAULT_LOCALE ? "defaultLocaleRequired" : "translationIncomplete",
        path: [text, locale],
      })
    }
  })

const createNewsletterIssue = issueTexts.safeExtend({ issueId: zod.uuidv7() })

const sendNewsletterIssue = zod.object({ issueId: fieldsZodSchemas.id })

const issueFilters = zod.object({
  createdAt: fieldsZodSchemas.dateRange.optional(),
  status: paginationZodSchemas.choicesFilter(NEWSLETTER_ISSUE.STATUSES).optional(),
})

const getNewsletterIssues = paginationZodSchemas.gridRequest.extend({
  filters: issueFilters.default({}),
  sorting: paginationZodSchemas.sorting(NEWSLETTER_ISSUE.SORT_COLUMNS),
})

export const newsletterIssueZodSchemas = {
  createNewsletterIssue,
  getNewsletterIssues,
  issueTexts,
  sendNewsletterIssue,
}
