import { type JSX, Suspense, useRef } from "react"

import { useForm, useSelector } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { lazyRouteComponent } from "@tanstack/react-router"
import { Send } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useTranslations } from "use-intl/react"
import { parse } from "yaml"
import * as zod from "zod"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALIZED_TEXT_MAX_LENGTH, type LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { localeField } from "~/src/modules/_core/utils/zod-fields"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"
import { useUnsavedChanges } from "~/src/hooks/use-unsaved-changes"

import { ADMIN_PAGE_CLASS } from "~/src/data/admin"
import { BLOG_AUTHOR, BLOG_TAGS, type BlogTag } from "~/src/data/blog"

import { isFilled } from "~/src/lib/localized-form"
import {
  POST_PUBLISH,
  POST_SAVE,
  type PostEditorData,
  postEditorQuery,
  publishPostMutation,
  publishStatusQuery,
  savePostDraftMutation,
} from "~/src/lib/post-editor"
import { formatPost, joinPost, mergeEditedBody, splitPost, writeFrontmatter } from "~/src/lib/post-mdx"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PostCheckboxField, PostTagsField, PostTextField } from "~/src/presentation/components/custom/admin/blog/post-fields"
import { PostPublishStatus } from "~/src/presentation/components/custom/admin/blog/post-publish-status"
import { FormLanguages, TranslationsSheet } from "~/src/presentation/components/custom/admin/form-languages"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

export const PostBodyEditor = lazyRouteComponent(
  () => import("~/src/presentation/components/custom/admin/blog/post-body-editor"),
  "PostBodyEditor",
)

type EditorData = Extract<PostEditorData, { configured: true }>

const LOCALIZED_FIELDS = ["title", "description", "excerpt", "metaTitle", "metaDescription", "imageAlt"] as const

type LocalizedField = (typeof LOCALIZED_FIELDS)[number]

const frontmatterSchema = zod.object({
  date: zod.string().optional(),
  description: zod.string().optional(),
  excerpt: zod.string().optional(),
  image: zod.string().optional(),
  imageAlt: zod.string().optional(),
  metaDescription: zod.string().optional(),
  metaTitle: zod.string().optional(),
  tags: zod.array(zod.enum(BLOG_TAGS)).optional(),
  title: zod.string().optional(),
})

const localizedField = zod.partialRecord(localeField, zod.string().max(LOCALIZED_TEXT_MAX_LENGTH, { error: "tooLong" }))

const postFormSchema = zod.object({
  body: zod.partialRecord(localeField, zod.string()),
  date: zod.iso.date({ error: "dateInvalid" }),
  description: localizedField,
  excerpt: localizedField,
  image: zod.union([zod.literal(""), zod.string().regex(/^\/\S+$/u)], { error: "imageInvalid" }),
  imageAlt: localizedField,
  metaDescription: localizedField,
  metaTitle: localizedField,
  revision: zod.boolean(),
  tags: zod.array(zod.enum(BLOG_TAGS)),
  title: localizedField.refine((title) => isFilled(title, I18N.DEFAULT_LOCALE), { error: "titleRequired", path: [I18N.DEFAULT_LOCALE] }),
})

type PostValues = zod.input<typeof postFormSchema>

interface ParsedFile {
  readonly body: string
  readonly frontmatter: zod.output<typeof frontmatterSchema>
  readonly locale: SupportedLocale
}

const parseFiles = (files: LocalizedText): readonly ParsedFile[] =>
  I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const source = files[locale]
    if (source === undefined) {
      return []
    }
    const { body, frontmatter } = splitPost(source)
    return [{ body, frontmatter: frontmatterSchema.safeParse(parse(frontmatter)).data ?? {}, locale }]
  })

const localizedValues = (parsed: readonly ParsedFile[], read: (file: ParsedFile) => string | undefined): LocalizedText =>
  Object.fromEntries(parsed.map((file) => [file.locale, read(file) ?? ""]))

const toValues = (files: LocalizedText, today: string): PostValues => {
  const parsed = parseFiles(files)
  const [shared] = parsed

  return {
    body: localizedValues(parsed, ({ body }) => body),
    date: shared?.frontmatter.date ?? today,
    description: localizedValues(parsed, ({ frontmatter }) => frontmatter.description),
    excerpt: localizedValues(parsed, ({ frontmatter }) => frontmatter.excerpt),
    image: shared?.frontmatter.image ?? "",
    imageAlt: localizedValues(parsed, ({ frontmatter }) => frontmatter.imageAlt),
    metaDescription: localizedValues(parsed, ({ frontmatter }) => frontmatter.metaDescription),
    metaTitle: localizedValues(parsed, ({ frontmatter }) => frontmatter.metaTitle),
    revision: false,
    tags: shared?.frontmatter.tags ?? [],
    title: localizedValues(parsed, ({ frontmatter }) => frontmatter.title),
  }
}

interface SourceInput {
  readonly baselines: Partial<Record<SupportedLocale, string>>
  readonly edited: ReadonlySet<SupportedLocale>
  readonly files: LocalizedText
  readonly today: string
  readonly values: PostValues
}

const localeSource = async (locale: SupportedLocale, { baselines, edited, files, today, values }: SourceInput) => {
  const original = files[locale]
  if (original === undefined && !isFilled(values.title, locale)) {
    return []
  }
  const parts = splitPost(original ?? "")
  const draft = values.body[locale] ?? ""
  const merged = mergeEditedBody({ edited: draft, normalized: baselines[locale] ?? parts.body, original: parts.body })
  const body = edited.has(locale) ? merged : parts.body
  const frontmatter = writeFrontmatter(parts.frontmatter, {
    fields: {
      ...Object.fromEntries(LOCALIZED_FIELDS.map((field: LocalizedField) => [field, values[field][locale]])),
      ...(original === undefined && { author: BLOG_AUTHOR.PIOTR_BOROWIECKI }),
      date: values.date,
      image: values.image,
      tags: values.tags,
      ...(values.revision && { updated: today }),
    },
    quoted: LOCALIZED_FIELDS,
  })
  const source = await formatPost(joinPost({ body: original === undefined ? draft : body, frontmatter }))

  return source === original ? [] : [[locale, source] as const]
}

const changedSources = async (input: SourceInput): Promise<LocalizedText> => {
  const entries = await Promise.all(I18N.SUPPORTED_LOCALES.map((locale) => localeSource(locale, input)))

  return Object.fromEntries(entries.flat())
}

interface PostEditorProps {
  readonly data: EditorData
  readonly slug: string
  readonly today: string
}

const usePostEditorForm = ({ data, slug, today }: PostEditorProps) => {
  const t = useTranslations("pages.admin.blog.editor")
  const tLocales = useTranslations("locales")
  const format = useFormatter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const baselines = useRef<Partial<Record<SupportedLocale, string>>>({})
  const edited = useRef(new Set<SupportedLocale>())
  const defaultValues = toValues(data.files, today)
  const unsaved = useUnsavedChanges(defaultValues)

  const languageList = (locales: readonly SupportedLocale[]): string => format.list(locales.map((locale) => tLocales(locale)))

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: postEditorQuery({ slug }).queryKey }),
      queryClient.invalidateQueries({ queryKey: publishStatusQuery({ slug }).queryKey }),
    ])

  const save = useMutation({
    ...savePostDraftMutation,
    onError: (error) => {
      toast.error(errorMessage(error))
    },
    onSuccess: async (result) => {
      if (result.outcome === POST_SAVE.SAVED) {
        toast.success(t("saved"))
        await refresh()
        return
      }
      if (result.outcome === POST_SAVE.INVALID) {
        toast.error(t("invalid", { languages: languageList(result.locales) }))
        return
      }
      toast.error(t(result.outcome === POST_SAVE.CONFLICT ? "conflict" : "unconfigured.title"))
    },
  })

  const publish = useMutation({
    ...publishPostMutation,
    onError: (error) => {
      toast.error(errorMessage(error))
    },
    onSuccess: async (result) => {
      if (result.outcome === POST_PUBLISH.PUBLISHED) {
        toast.success(t("published", { number: result.pullRequest.number }))
        await refresh()
        return
      }
      if (result.outcome === POST_PUBLISH.INCOMPLETE) {
        toast.error(t("incomplete", { languages: languageList(result.locales) }))
        return
      }
      toast.error(t(result.outcome === POST_PUBLISH.CONFLICT ? "conflict" : "unconfigured.title"))
    },
  })

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },
    onSubmit: async ({ value }) => {
      const files = await changedSources({ baselines: baselines.current, edited: edited.current, files: data.files, today, values: value })
      if (Object.keys(files).length === 0) {
        unsaved.markSaved(value)
        toast.info(t("unchanged"))
        return
      }
      save.mutate(
        { files, head: data.head, slug },
        {
          onSuccess: ({ outcome }) => {
            if (outcome === POST_SAVE.SAVED) {
              unsaved.markSaved(value)
            }
          },
        },
      )
    },
    validators: { onChange: postFormSchema },
  })

  const languages = useFormLocale(form, ({ description, excerpt, metaDescription, metaTitle, title }) => ({
    texts: { description, excerpt, metaDescription, metaTitle, title },
  }))

  return { baselines, edited, form, isSaving: save.isPending, isUnsaved: () => unsaved.isUnsaved(form), languages, publish }
}

const BodyPending = (): JSX.Element => <Skeleton className="h-96 w-full rounded-md" />

type PostEditorForm = ReturnType<typeof usePostEditorForm>

const PostContent = ({ data, editor }: { readonly data: EditorData; readonly editor: PostEditorForm }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const { baselines, edited, form, languages } = editor
  const { locale, texts } = languages
  const published = splitPost(data.published[locale] ?? "").body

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
            <TranslationsSheet
              fields={[
                { id: "title", label: t("fields.title") },
                { id: "description", label: t("fields.description") },
                { id: "excerpt", label: t("fields.excerpt") },
              ]}
              languages={languages}
            >
              {(text, language, label) => (
                <form.Field name={`${text}.${language}`}>
                  {(field) => (
                    <PostTextField
                      field={field}
                      id={`translation-${text}-${language}`}
                      isMultiline={text !== "title"}
                      label={label}
                      lang={language}
                    />
                  )}
                </form.Field>
              )}
            </TranslationsSheet>
          </FormLanguages>
          {(["title", "description", "excerpt"] as const).map((field) => (
            <form.Field key={`${field}-${locale}`} name={`${field}.${locale}`}>
              {(control) => (
                <PostTextField
                  field={control}
                  id={`post-${field}-${locale}`}
                  isMultiline={field !== "title"}
                  label={t(`fields.${field}`)}
                  lang={locale}
                  source={texts[field][I18N.DEFAULT_LOCALE]}
                />
              )}
            </form.Field>
          ))}
          <div className="flex flex-col gap-2">
            <FieldLabel id={`post-body-${locale}-label`}>{t("fields.body")}</FieldLabel>
            <form.Field key={`body-${locale}`} name={`body.${locale}`}>
              {(control) => (
                <Suspense fallback={<BodyPending />}>
                  <PostBodyEditor
                    diffMarkdown={published}
                    key={locale}
                    label={t("fields.body")}
                    lang={locale}
                    markdown={control.state.value ?? ""}
                    onChange={(markdown) => {
                      edited.current.add(locale)
                      control.handleChange(markdown)
                    }}
                    onNormalize={(markdown) => {
                      baselines.current[locale] ??= markdown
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

const PostDetails = ({ editor }: { readonly editor: PostEditorForm }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const { form, languages } = editor
  const { locale } = languages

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
            {(control) => <PostTextField field={control} id="post-date" isCode label={t("fields.date")} />}
          </form.Field>
          <form.Field name="revision">
            {(control) => (
              <PostCheckboxField
                description={t("fields.revisionHint")}
                id="post-revision"
                isSelected={control.state.value}
                label={t("fields.revision")}
                onChange={control.handleChange}
              />
            )}
          </form.Field>
          <form.Field name="tags">
            {(control) => (
              <PostTagsField
                label={t("fields.tags")}
                onChange={(tags: BlogTag[]) => {
                  control.handleChange(tags)
                }}
                value={control.state.value}
              />
            )}
          </form.Field>
          <form.Field name="image">
            {(control) => <PostTextField field={control} id="post-image" isCode label={t("fields.image")} />}
          </form.Field>
          {(["imageAlt", "metaTitle", "metaDescription"] as const).map((field) => (
            <form.Field key={`${field}-${locale}`} name={`${field}.${locale}`}>
              {(control) => (
                <PostTextField
                  field={control}
                  id={`post-${field}-${locale}`}
                  isMultiline={field !== "metaTitle"}
                  label={t(`fields.${field}`)}
                  lang={locale}
                />
              )}
            </form.Field>
          ))}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

const PublishButton = ({
  editor,
  head,
  slug,
}: {
  readonly editor: PostEditorForm
  readonly head: string
  readonly slug: string
}): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const isDirty = useSelector(editor.form.store, (state) => state.isDirty)

  return (
    <Button
      className="h-9 gap-2"
      isDisabled={isDirty}
      isPending={editor.publish.isPending}
      onPress={() => {
        editor.publish.mutate({ head, slug })
      }}
      size="sm"
    >
      <Send aria-hidden className="size-4" />
      {t("publish")}
    </Button>
  )
}

export const PostEditor = ({ data, slug, today }: PostEditorProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const editor = usePostEditorForm({ data, slug, today })

  const { form, isSaving, languages } = editor
  const { head } = data

  return (
    <form
      className={ADMIN_PAGE_CLASS}
      noValidate
      onSubmit={(event) => {
        void submitForm(event, form, languages.showFirstInvalid)
      }}
    >
      <PageHeader
        actions={
          <>
            <Button className="h-9" isPending={isSaving} size="sm" type="submit" variant="outline">
              {t("save")}
            </Button>
            {head === undefined && (
              <Button className="h-9 gap-2" isDisabled size="sm">
                <Send aria-hidden className="size-4" />
                {t("publish")}
              </Button>
            )}
            {head !== undefined && <PublishButton editor={editor} head={head} slug={slug} />}
          </>
        }
        back={{ label: t("back"), to: ROUTES.ADMIN.BLOG }}
        description={`${ROUTES.BLOG.INDEX}/${slug}`}
        title={isFilled(languages.texts.title, I18N.DEFAULT_LOCALE) ? languages.texts.title[I18N.DEFAULT_LOCALE] : t("newTitle")}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <PostContent data={data} editor={editor} />
        <div className="flex flex-col gap-6">
          <PostPublishStatus hasDraft={head !== undefined} slug={slug} />
          <PostDetails editor={editor} />
        </div>
      </div>
      <UnsavedChangesDialog isUnsaved={editor.isUnsaved} />
    </form>
  )
}
