import type { JSX } from "react"

import { Plus } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import { ORDERING } from "~/src/modules/_core/constants/ordering"
import type { Course } from "~/src/modules/course/course.types"

import type { useCourseForm } from "~/src/hooks/courses/use-course-form"
import { useEditableList } from "~/src/hooks/forms/use-editable-list"

import { Button } from "~/src/presentation/components/shadcn/button"
import { FieldLegend, FieldSet } from "~/src/presentation/components/shadcn/field"

import { CourseCompactField } from "~/src/presentation/components/custom/admin/courses/course-compact-field"
import { RemoveItemButton } from "~/src/presentation/components/custom/admin/courses/remove-item-button"

interface CourseFormListProps {
  readonly form: ReturnType<typeof useCourseForm>["form"]
  readonly list: keyof Pick<Course["select"], "outcomes" | "prerequisites">
  readonly locale: I18n["locale"]
}

export const CourseFormList = ({ form, list, locale }: CourseFormListProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  const { addRef, focusNeighbour, listRef } = useEditableList()

  return (
    <form.Field key={locale} mode="array" name={`${list}.${locale}`}>
      {(field) => {
        const items = field.state.value ?? []

        return (
          <FieldSet className="gap-2">
            <div className="flex items-center justify-between gap-3">
              <FieldLegend className="mb-0" variant="label">
                {t(`${list}.label`)}
              </FieldLegend>
              <span className="font-mono text-spec text-muted-foreground">{locale}</span>
            </div>
            {items.length > 0 && (
              <ol className="flex flex-col gap-2" ref={listRef}>
                {items.map(({ id }, index) => (
                  <li key={id}>
                    <div className="flex items-start gap-2">
                      <form.Field name={`${list}.${locale}[${index}].text`}>
                        {(item) => (
                          <CourseCompactField
                            field={item}
                            label={t(`${list}.item`, { number: index + ORDERING.FIRST_POSITION })}
                            lang={locale}
                          />
                        )}
                      </form.Field>
                      <RemoveItemButton
                        aria-label={t(`${list}.remove`, { number: index + ORDERING.FIRST_POSITION })}
                        onPress={() => {
                          focusNeighbour(index)
                          field.removeValue(index)
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <Button
              className="self-start"
              isDisabled={items.length >= LOCALIZED_TEXT.LIST_MAX_ITEMS}
              onPress={() => {
                field.pushValue({ id: crypto.randomUUID(), text: "" })
              }}
              ref={addRef}
              size="sm"
              variant="outline"
            >
              <Plus aria-hidden className="size-4" />
              {t(`${list}.add`)}
            </Button>
          </FieldSet>
        )
      }}
    </form.Field>
  )
}
