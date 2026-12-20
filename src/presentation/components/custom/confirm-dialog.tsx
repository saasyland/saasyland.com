import type { ComponentProps, JSX } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/src/presentation/components/shadcn/alert-dialog"

interface ConfirmDialogProps
  extends
    Omit<ComponentProps<typeof AlertDialog>, "children">,
    Pick<ComponentProps<typeof AlertDialogAction>, "isDisabled" | "variant">,
    Required<Pick<ComponentProps<typeof AlertDialogAction>, "onPress">> {
  readonly cancel: string
  readonly confirm: string
  readonly description: string
  readonly title: string
}

export const ConfirmDialog = ({
  cancel,
  confirm,
  description,
  isDisabled = false,
  onPress,
  title,
  variant = "destructive",
  ...props
}: ConfirmDialogProps): JSX.Element => (
  <AlertDialog {...props}>
    <AlertDialogHeader>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription>{description}</AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>{cancel}</AlertDialogCancel>
      <AlertDialogAction isDisabled={isDisabled} onPress={onPress} variant={variant}>
        {confirm}
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialog>
)
