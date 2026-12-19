import { type JSX, useCallback } from "react"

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

interface UnsavedChangesForm {
  readonly state: {
    readonly isDefaultValue: boolean
    readonly isDirty: boolean
  }
}

export const UnsavedChangesDialog = ({ form }: { readonly form: UnsavedChangesForm }): JSX.Element => {
  const t = useTranslations("pages.admin.components.unsavedChanges")

  const hasUnsavedChanges = useCallback(() => form.state.isDirty && !form.state.isDefaultValue, [form])
  const { proceed, reset, status } = useBlocker({
    enableBeforeUnload: hasUnsavedChanges,
    shouldBlockFn: hasUnsavedChanges,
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
