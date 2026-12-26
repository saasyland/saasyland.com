import { CheckIcon } from "lucide-react"
import { CheckboxButton, CheckboxField, type CheckboxFieldProps, composeRenderProps } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const Checkbox = ({ className, children, ...props }: Readonly<CheckboxFieldProps>) => (
  <CheckboxField data-slot="checkbox-field" {...props}>
    <CheckboxButton
      data-slot="checkbox"
      className={cn(
        "peer relative flex size-4 shrink-0 items-center justify-center rounded-sm border border-input transition-colors outline-none group-has-disabled/field:opacity-50 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-primary data-focus-visible:border-ring data-focus-visible:ring-3 data-focus-visible:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 dark:data-invalid:border-destructive/50 dark:data-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground dark:data-checked:bg-primary data-selected:border-primary data-selected:bg-primary data-selected:text-primary-foreground data-invalid:data-selected:border-primary dark:data-selected:bg-primary data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
    >
      {composeRenderProps(children, (renderedChildren, { isIndeterminate, isSelected }) => (
        <>
          <span data-slot="checkbox-indicator" className="grid place-content-center text-current transition-none [&>svg]:size-3.5">
            {(isSelected || isIndeterminate) && <CheckIcon />}
          </span>
          {renderedChildren}
        </>
      ))}
    </CheckboxButton>
  </CheckboxField>
)

export { Checkbox }
