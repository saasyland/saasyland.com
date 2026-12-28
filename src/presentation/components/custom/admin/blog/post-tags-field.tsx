import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"

import { FieldLegend, FieldSet } from "~/src/presentation/components/shadcn/field"
import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

interface PostTagsFieldProps {
  readonly onChange: (tags: Blog["tag"][]) => void
  readonly value: readonly Blog["tag"][]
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
          onChange(BLOG.TAGS.filter((tag) => keys.has(tag)))
        }}
        selectedKeys={value}
        selectionMode="multiple"
        size="sm"
        variant="outline"
      >
        {BLOG.TAGS.map((tag) => (
          <ToggleGroupItem id={tag} key={tag}>
            {t(`pages.blog.tags.${tag}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </FieldSet>
  )
}
