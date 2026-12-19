import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/src/presentation/components/shadcn/alert-dialog"

interface CurriculumDeleteDialogProps extends Readonly<Omit<ComponentProps<typeof AlertDialog>, "children">> {
  readonly body: string
  readonly onConfirm: () => void
  readonly title: string
}

export const CurriculumDeleteDialog = ({ body, onConfirm, title, ...props }: CurriculumDeleteDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.curriculum")

  return (
    <AlertDialog {...props}>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{body}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
        <AlertDialogAction onPress={onConfirm} variant="destructive">
          {t("delete")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialog>
  )
}
