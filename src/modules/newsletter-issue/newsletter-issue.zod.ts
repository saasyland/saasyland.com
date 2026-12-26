import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { choiceOf, paginationSchema, searchTextField, sortingOf } from "~/src/modules/_core/utils/pagination"
import { dateRangeField, idField, localeField } from "~/src/modules/_core/utils/zod-fields"
import {
  NEWSLETTER_ISSUE_BODY_MAX_LENGTH,
  NEWSLETTER_ISSUE_SORT_COLUMNS,
  NEWSLETTER_ISSUE_STATUSES,
  NEWSLETTER_ISSUE_SUBJECT_MAX_LENGTH,
  NEWSLETTER_ISSUE_TEXTS,
} from "~/src/modules/newsletter-issue/newsletter-issue.constants"

import { isFilled } from "~/src/lib/forms/localized-form"

const issueText = ({ maxLength, tooLong }: { readonly maxLength: number; readonly tooLong: string }) =>
  zod.partialRecord(localeField, zod.string().trim().max(maxLength, { error: tooLong }))

const issueTexts = zod
  .object({
    body: issueText({ maxLength: NEWSLETTER_ISSUE_BODY_MAX_LENGTH, tooLong: "bodyTooLong" }),
    subject: issueText({ maxLength: NEWSLETTER_ISSUE_SUBJECT_MAX_LENGTH, tooLong: "subjectTooLong" }),
  })
  .superRefine((texts, context) => {
    const missing = I18N.SUPPORTED_LOCALES.flatMap((locale) => {
      const empty = NEWSLETTER_ISSUE_TEXTS.filter((text) => !isFilled({ locale, value: texts[text] }))
      const isStarted = empty.length < NEWSLETTER_ISSUE_TEXTS.length || locale === I18N.DEFAULT_LOCALE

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

const sendNewsletterIssue = zod.object({ issueId: idField })

const issueFilters = zod.object({
  createdAt: dateRangeField.optional(),
  status: zod.array(choiceOf(NEWSLETTER_ISSUE_STATUSES)).max(NEWSLETTER_ISSUE_STATUSES.length).optional(),
})

const getNewsletterIssues = paginationSchema.extend({
  filters: issueFilters.default({}),
  search: searchTextField.default(""),
  sorting: sortingOf(NEWSLETTER_ISSUE_SORT_COLUMNS),
})

export const newsletterIssueZodSchemas = {
  createNewsletterIssue,
  getNewsletterIssues,
  issueTexts,
  sendNewsletterIssue,
}
