import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { BLOG_TAGS, type BlogTag } from "~/src/data/blog"

import { FieldLegend, FieldSet } from "~/src/presentation/components/shadcn/field"
import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

interface PostTagsFieldProps {
  readonly onChange: (tags: BlogTag[]) => void
  readonly value: readonly BlogTag[]
}

export const PostTagsField = ({ onChange, value }: PostTagsFieldProps): JSX.Element => {
  const t = useTranslations()

  return (
    <FieldSet>
      <FieldLegend variant="label">{t("pages.admin.blog.editor.fields.tags")}</FieldLegend>
      <ToggleGroup
        aria-label={t("pages.admin.blog.editor.fields.tags")}
        className="flex-wrap"
        onSelectionChange={(keys) => {
          onChange(BLOG_TAGS.filter((tag) => keys.has(tag)))
        }}
        selectedKeys={value}
        selectionMode="multiple"
        size="sm"
        variant="outline"
      >
        {BLOG_TAGS.map((tag) => (
          <ToggleGroupItem id={tag} key={tag}>
            {t(`pages.blog.tags.${tag}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </FieldSet>
  )
}
