import { Label as LabelPrimitive, type LabelProps } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const Label = ({ className, ...props }: Readonly<LabelProps>) => (
  <LabelPrimitive
    className={cn(
      "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-data-disabled:opacity-50",
      className,
    )}
    data-slot="label"
    {...props}
  />
)

export { Label }
