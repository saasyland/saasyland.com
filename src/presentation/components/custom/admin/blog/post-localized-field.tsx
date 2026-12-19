import type { ComponentProps, JSX } from "react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { PostEditorForm } from "~/src/hooks/use-post-editor-form"

import type { PostText } from "~/src/lib/post-form"

import { PostTextAreaField } from "~/src/presentation/components/custom/admin/blog/post-text-area-field"
import { PostTextField } from "~/src/presentation/components/custom/admin/blog/post-text-field"

const SINGLE_LINE_TEXTS: ReadonlySet<PostText> = new Set(["title", "metaTitle"])

interface PostLocalizedFieldProps extends Readonly<Pick<ComponentProps<typeof PostTextField>, "id" | "label" | "source">> {
  readonly form: PostEditorForm["form"]
  readonly language: SupportedLocale
  readonly text: PostText
}

export const PostLocalizedField = ({ form, language, text, ...props }: PostLocalizedFieldProps): JSX.Element => {
  const TextField = SINGLE_LINE_TEXTS.has(text) ? PostTextField : PostTextAreaField

  return (
    <form.Field key={`${text}-${language}`} name={`${text}.${language}`}>
      {(field) => <TextField field={field} lang={language} {...props} />}
    </form.Field>
  )
}
