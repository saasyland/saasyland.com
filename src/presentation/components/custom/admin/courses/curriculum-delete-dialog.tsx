import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

export const CurriculumDeleteDialog = (props: Omit<ComponentProps<typeof ConfirmDialog>, "cancel" | "confirm">): JSX.Element => {
  const t = useTranslations("pages.admin.courses.curriculum")

  return <ConfirmDialog cancel={t("cancel")} confirm={t("delete")} {...props} />
}
