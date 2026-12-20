import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { PostEditorForm } from "~/src/hooks/use-post-editor-form"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { PostFieldError } from "~/src/presentation/components/custom/admin/blog/post-field-error"
import { PostLocalizedField } from "~/src/presentation/components/custom/admin/blog/post-localized-field"
import { PostRevisionField } from "~/src/presentation/components/custom/admin/blog/post-revision-field"
import { PostTagsField } from "~/src/presentation/components/custom/admin/blog/post-tags-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"

const DETAIL_TEXTS = ["imageAlt", "metaTitle", "metaDescription"] as const

export const PostDetails = ({ form, languages }: Readonly<Pick<PostEditorForm, "form" | "languages">>): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("details")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <form.Field name="date">
            {(field) => (
              <LocalizedTextField className="font-mono" field={field} id="post-date" label={t("fields.date")}>
                <PostFieldError field={field} id="post-date-error" />
              </LocalizedTextField>
            )}
          </form.Field>
          <form.Field name="revision">
            {(field) => <PostRevisionField isSelected={field.state.value} onChange={field.handleChange} />}
          </form.Field>
          <form.Field name="tags">{(field) => <PostTagsField onChange={field.handleChange} value={field.state.value} />}</form.Field>
          <form.Field name="image">
            {(field) => (
              <LocalizedTextField className="font-mono" field={field} id="post-image" label={t("fields.image")}>
                <PostFieldError field={field} id="post-image-error" />
              </LocalizedTextField>
            )}
          </form.Field>
          {DETAIL_TEXTS.map((text) => (
            <PostLocalizedField
              form={form}
              id={`post-${text}-${languages.locale}`}
              key={text}
              label={t(`fields.${text}`)}
              language={languages.locale}
              text={text}
            />
          ))}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
