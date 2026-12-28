import type { ComponentProps, JSX, PropsWithChildren } from "react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

interface DialogFormProps<TName extends string> extends PropsWithChildren, Pick<ComponentProps<typeof Button>, "isPending" | "variant"> {
  readonly cancel?: string
  readonly confirm: string
  readonly description?: string
  readonly form: Form<TName>["submitTarget"]
  readonly revealInvalid?: () => void
  readonly title: string
}

export const DialogForm = <TName extends string>({
  cancel,
  children,
  confirm,
  description,
  isPending = false,
  title,
  variant = "default",
  ...submission
}: DialogFormProps<TName>): JSX.Element => (
  <form
    className="flex flex-col gap-4"
    method="post"
    noValidate
    onSubmit={(event) => {
      void submitForm({ ...submission, event })
    }}
  >
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
      {description && <DialogDescription>{description}</DialogDescription>}
    </DialogHeader>
    <FieldGroup className="empty:hidden">{children}</FieldGroup>
    <DialogFooter>
      {cancel && <DialogClose>{cancel}</DialogClose>}
      <Button isPending={isPending} type="submit" variant={variant}>
        {confirm}
      </Button>
    </DialogFooter>
  </form>
)
