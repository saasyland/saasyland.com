import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { COURSE_DOCUMENT_ENTITIES, type COURSE_IMPORT } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

interface ImportCoursesPlanProps {
  readonly plan: Extract<Course["importResult"], { outcome: typeof COURSE_IMPORT.VALID }>
}

export const ImportCoursesPlan = ({ plan }: ImportCoursesPlanProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.transfer.plan")

  if (plan.changes === 0) {
    return <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">{t("noChanges")}</p>
  }

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
      <output className="block font-medium text-foreground">{t("title")}</output>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        {COURSE_DOCUMENT_ENTITIES.map((entity) => (
          <div className="contents" key={entity}>
            <dt className="font-medium text-foreground">{t(`entities.${entity}`)}</dt>
            <dd className="text-muted-foreground tabular-nums">{t("tally", { ...plan.tallies[entity] })}</dd>
          </div>
        ))}
      </dl>
      {plan.files > 0 && <p className="mt-3 text-destructive">{t("files", { count: plan.files })}</p>}
      {plan.warnings.length > 0 && (
        <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          {plan.warnings.map((warning) => (
            <li key={`${warning.course}/${warning.lesson}`}>{t("videoMissing", warning)}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
