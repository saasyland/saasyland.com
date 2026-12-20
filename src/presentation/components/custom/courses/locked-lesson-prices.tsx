import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { COURSE_ACCESS_GRANTS } from "~/src/modules/lesson/lesson.access"

export const LockedLessonPrices = (): JSX.Element => {
  const t = useTranslations()
  const format = useFormatter()

  return (
    <>
      {COURSE_ACCESS_GRANTS.map(({ key, offer, price }) => (
        <p className="mt-4 text-label text-ring uppercase" key={key}>
          {t("pages.courses.lesson.locked.paid.price", { offer: t(offer), price: format.number(price, CURRENCY_FORMAT) })}
        </p>
      ))}
    </>
  )
}
