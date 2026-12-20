import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

const TITLE_ID = "lesson-transcript"

export const LessonTranscriptSection = ({
  children,
  ...props
}: Omit<ComponentProps<"section">, "aria-labelledby" | "className">): JSX.Element => {
  const t = useTranslations("pages.courses.lesson")

  return (
    <section aria-labelledby={TITLE_ID} className="mt-10" {...props}>
      <h2 className="text-title text-foreground" id={TITLE_ID}>
        {t("transcript")}
      </h2>
      {children}
    </section>
  )
}
