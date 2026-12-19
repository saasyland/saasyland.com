import type { JSX } from "react"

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

export const selectUnsavedChanges = ({
  isDefaultValue,
  isDirty,
}: {
  readonly isDefaultValue: boolean
  readonly isDirty: boolean
}): boolean => isDirty && !isDefaultValue

export const UnsavedChangesDialog = ({ hasUnsavedChanges }: { readonly hasUnsavedChanges: boolean }): JSX.Element => {
  const t = useTranslations("pages.admin.components.unsavedChanges")

  const { proceed, reset, status } = useBlocker({
    enableBeforeUnload: hasUnsavedChanges,
    shouldBlockFn: () => hasUnsavedChanges,
    withResolver: true,
  })

  return (
    <AlertDialog
      isOpen={status === "blocked"}
      onOpenChange={() => {
        reset?.()
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>{t("title")}</AlertDialogTitle>
        <AlertDialogDescription>{t("description")}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{t("stay")}</AlertDialogCancel>
        <Button
          onPress={() => {
            proceed?.()
          }}
          variant="destructive"
        >
          {t("leave")}
        </Button>
      </AlertDialogFooter>
    </AlertDialog>
  )
}
