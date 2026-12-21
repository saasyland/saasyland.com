import type { ComponentProps, JSX } from "react"

import type { LucideIcon } from "lucide-react"
import { FileTrigger } from "react-aria-components"

import { type FieldErrors, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { chosenFile } from "~/src/lib/chosen-file"

import { Button } from "~/src/presentation/components/shadcn/button"

interface ChooseFileButtonProps extends Pick<ComponentProps<typeof FileTrigger>, "acceptedFileTypes"> {
  readonly field: FieldErrors
  readonly fieldId: string
  readonly icon: LucideIcon
  readonly label: string
  readonly onChoose: (file?: File) => void
}

export const ChooseFileButton = ({ field, fieldId, icon: Icon, label, onChoose, ...props }: ChooseFileButtonProps): JSX.Element => (
  <FileTrigger
    onSelect={(files) => {
      onChoose(chosenFile(files))
    }}
    {...props}
  >
    <Button aria-describedby={`${fieldId}-error`} aria-invalid={isFieldInvalid(field)} size="sm" variant="outline">
      <Icon aria-hidden className="size-4" />
      {label}
    </Button>
  </FileTrigger>
)
