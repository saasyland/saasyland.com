import type { JSX } from "react"

import { Plus } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALIZED_LIST_MAX_ITEMS } from "~/src/modules/_core/constants/localized-text"

import type { useCourseForm } from "~/src/hooks/use-course-form"
import { useEditableList } from "~/src/hooks/use-editable-list"

import { Button } from "~/src/presentation/components/shadcn/button"
import { FieldLegend, FieldSet } from "~/src/presentation/components/shadcn/field"

import { CourseCompactField } from "~/src/presentation/components/custom/admin/courses/course-compact-field"
import { RemoveItemButton } from "~/src/presentation/components/custom/admin/courses/remove-item-button"

const LIST_NUMBER_BASE = 1

interface CourseFormListProps {
  readonly form: ReturnType<typeof useCourseForm>["form"]
  readonly list: "outcomes" | "prerequisites"
  readonly locale: SupportedLocale
}

export const CourseFormList = ({ form, list, locale }: CourseFormListProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  const { addRef, listRef, removeItem } = useEditableList()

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
                            id={`course-${list}-${locale}-${String(index)}`}
                            label={t(`${list}.item`, { number: index + LIST_NUMBER_BASE })}
                            lang={locale}
                          />
                        )}
                      </form.Field>
                      <RemoveItemButton
                        aria-label={t(`${list}.remove`, { number: index + LIST_NUMBER_BASE })}
                        onPress={() => {
                          removeItem({
                            index,

                            remove: () => {
                              field.removeValue(index)
                            },
                          })
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <Button
              className="self-start"
              isDisabled={items.length >= LOCALIZED_LIST_MAX_ITEMS}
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
