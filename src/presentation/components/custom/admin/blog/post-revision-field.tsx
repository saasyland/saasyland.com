import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

const REVISION_HINT_ID = "post-revision-hint"
const REVISION_LABEL_ID = "post-revision-label"

export const PostRevisionField = (props: ComponentProps<typeof Checkbox>): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.fields")

  return (
    <Field orientation="horizontal">
      <Checkbox aria-describedby={REVISION_HINT_ID} aria-labelledby={REVISION_LABEL_ID} {...props} />
      <FieldContent>
        <FieldTitle id={REVISION_LABEL_ID}>{t("revision")}</FieldTitle>
        <FieldDescription id={REVISION_HINT_ID}>{t("revisionHint")}</FieldDescription>
      </FieldContent>
    </Field>
  )
}
