import type { ComponentProps, JSX } from "react"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { Blog } from "~/src/modules/_core/types/blog"

import { PostFieldError } from "~/src/presentation/components/custom/admin/blog/post-field-error"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"

const SINGLE_LINE_TEXTS: ReadonlySet<Blog["postText"]> = new Set(["title", "metaTitle"])

interface PostLocalizedFieldProps extends Readonly<Pick<ComponentProps<typeof LocalizedTextField>, "id" | "label" | "source">> {
  readonly form: Blog["postEditorForm"]["form"]
  readonly language: I18n["locale"]
  readonly text: Blog["postText"]
}

export const PostLocalizedField = ({ form, id, language, text, ...props }: PostLocalizedFieldProps): JSX.Element => {
  const TextField = SINGLE_LINE_TEXTS.has(text) ? LocalizedTextField : LocalizedTextAreaField

  return (
    <form.Field key={`${text}-${language}`} name={`${text}.${language}`}>
      {(field) => (
        <TextField field={field} id={id} lang={language} {...props}>
          <PostFieldError field={field} id={`${id}-error`} />
        </TextField>
      )}
    </form.Field>
  )
}
