import type { ComponentProps, JSX, ReactNode } from "react"

import { FileTrigger } from "react-aria-components"

import { type FieldErrors, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { chosenFile } from "~/src/lib/chosen-file"

import { Button } from "~/src/presentation/components/shadcn/button"

interface ChooseFileButtonProps extends Pick<ComponentProps<typeof FileTrigger>, "acceptedFileTypes"> {
  readonly field: FieldErrors
  readonly fieldId: string
  readonly icon: ReactNode
  readonly label: string
  readonly onChoose: (file?: File) => void
}

export const ChooseFileButton = ({ field, fieldId, icon, label, onChoose, ...props }: ChooseFileButtonProps): JSX.Element => (
  <FileTrigger
    onSelect={(files) => {
      onChoose(chosenFile(files))
    }}
    {...props}
  >
    <Button
      aria-describedby={`${fieldId}-error`}
      aria-invalid={isFieldInvalid(field)}
      className="[&_svg]:size-4"
      size="sm"
      variant="outline"
    >
      {icon}
      {label}
    </Button>
  </FileTrigger>
)
