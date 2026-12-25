import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { type COURSE_IMPORT, COURSE_VALIDATION_PARAMS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

interface ImportCoursesProblemsProps {
  readonly result: Extract<Course["importResult"], { outcome: typeof COURSE_IMPORT.INVALID }>
}

export const ImportCoursesProblems = ({ result }: ImportCoursesProblemsProps): JSX.Element => {
  const t = useTranslations()
  const hidden = result.problemCount - result.problems.length

  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm" role="alert">
      <p className="font-medium text-destructive">{t("pages.admin.courses.transfer.plan.problems", { count: result.problemCount })}</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
        {result.problems.map(({ message, path }) => {
          const key = `course.validations.${message}`

          return (
            <li key={`${path}:${message}`}>
              {path !== "" && (
                <>
                  <code className="font-mono text-spec">{path}</code>{" "}
                </>
              )}
              {t.has(key) ? t(key, COURSE_VALIDATION_PARAMS[message]) : t("course.validations.valueInvalid")}
            </li>
          )
        })}
      </ul>
      {hidden > 0 && <p className="mt-2 text-muted-foreground">{t("pages.admin.courses.transfer.plan.moreProblems", { count: hidden })}</p>}
    </div>
  )
}
