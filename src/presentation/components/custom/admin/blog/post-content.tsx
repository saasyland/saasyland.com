import { type JSX, Suspense } from "react"

import { lazyRouteComponent } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Blog } from "~/src/modules/_core/types/blog"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

import { splitPost } from "~/src/lib/blog/post-mdx"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PostLocalizedField } from "~/src/presentation/components/custom/admin/blog/post-localized-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

const PostBodyEditor = lazyRouteComponent(
  () => import("~/src/presentation/components/custom/admin/blog/post-body-editor"),
  "PostBodyEditor",
)

const CONTENT_TEXTS = ["title", "description", "excerpt"] as const

interface PostContentProps extends Readonly<Pick<Blog["postEditorForm"], "form" | "languages">> {
  readonly published: LocalizedText["localizedText"]
}

export const PostContent = ({ form, languages, published }: PostContentProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const { locale, texts } = languages

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("content")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <FormLanguages languages={languages}>
            <TranslationsSheet fields={CONTENT_TEXTS.map((text) => ({ id: text, label: t(`fields.${text}`) }))} languages={languages}>
              {({ label, language, text }) => (
                <PostLocalizedField form={form} id={`translation-${text}-${language}`} label={label} language={language} text={text} />
              )}
            </TranslationsSheet>
          </FormLanguages>
          {CONTENT_TEXTS.map((text) => (
            <PostLocalizedField
              form={form}
              id={`post-${text}-${locale}`}
              key={text}
              label={t(`fields.${text}`)}
              language={locale}
              source={texts[text]}
              text={text}
            />
          ))}
          <div className="flex flex-col gap-2">
            <FieldLabel>{t("fields.body")}</FieldLabel>
            <form.Field key={`body-${locale}`} name={`body.${locale}`}>
              {(field) => (
                <Suspense fallback={<Skeleton className="h-96 w-full rounded-md" />}>
                  <PostBodyEditor
                    aria-label={t("fields.body")}
                    diffMarkdown={splitPost(published[locale] ?? "").body}
                    key={locale}
                    lang={locale}
                    markdown={field.state.value ?? ""}
                    onChange={field.handleChange}
                    onNormalize={(markdown) => {
                      form.setFieldValue(`normalizedBody.${locale}`, (normalized) => normalized ?? markdown, {
                        dontRunListeners: true,
                        dontUpdateMeta: true,
                        dontValidate: true,
                      })
                    }}
                  />
                </Suspense>
              )}
            </form.Field>
          </div>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
