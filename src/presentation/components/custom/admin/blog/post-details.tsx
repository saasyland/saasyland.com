import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { PostEditorForm } from "~/src/hooks/use-post-editor-form"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { PostLocalizedField } from "~/src/presentation/components/custom/admin/blog/post-localized-field"
import { PostRevisionField } from "~/src/presentation/components/custom/admin/blog/post-revision-field"
import { PostTagsField } from "~/src/presentation/components/custom/admin/blog/post-tags-field"
import { PostTextField } from "~/src/presentation/components/custom/admin/blog/post-text-field"

const DETAIL_TEXTS = ["imageAlt", "metaTitle", "metaDescription"] as const

type PostDetailsProps = Readonly<Pick<PostEditorForm, "form" | "languages">>

export const PostDetails = ({ form, languages: { locale } }: PostDetailsProps): JSX.Element => {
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
            {(field) => <PostTextField className="font-mono" field={field} id="post-date" label={t("fields.date")} />}
          </form.Field>
          <form.Field name="revision">
            {(field) => <PostRevisionField isSelected={field.state.value} onChange={field.handleChange} />}
          </form.Field>
          <form.Field name="tags">{(field) => <PostTagsField onChange={field.handleChange} value={field.state.value} />}</form.Field>
          <form.Field name="image">
            {(field) => <PostTextField className="font-mono" field={field} id="post-image" label={t("fields.image")} />}
          </form.Field>
          {DETAIL_TEXTS.map((text) => (
            <PostLocalizedField
              form={form}
              id={`post-${text}-${locale}`}
              key={text}
              label={t(`fields.${text}`)}
              language={locale}
              text={text}
            />
          ))}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
