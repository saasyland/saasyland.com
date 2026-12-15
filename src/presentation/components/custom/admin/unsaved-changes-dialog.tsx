import type { JSX } from "react"

import { noop } from "@tanstack/react-query"
import { useBlocker } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

export const UnsavedChangesDialog = ({ isUnsaved }: { readonly isUnsaved: () => boolean }): JSX.Element => {
  const t = useTranslations("components.custom.unsaved-changes-dialog")

  const {
    proceed = noop,
    reset = noop,
    status,
  } = useBlocker({ enableBeforeUnload: isUnsaved, shouldBlockFn: isUnsaved, withResolver: true })

  return (
    <AlertDialog isOpen={status === "blocked"} onOpenChange={reset}>
      <AlertDialogHeader>
        <AlertDialogTitle>{t("title")}</AlertDialogTitle>
        <AlertDialogDescription>{t("description")}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{t("keepEditing")}</AlertDialogCancel>
        <Button onPress={proceed} variant="destructive">
          {t("discard")}
        </Button>
      </AlertDialogFooter>
    </AlertDialog>
  )
}
