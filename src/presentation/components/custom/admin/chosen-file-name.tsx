import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { TEXT_SEPARATOR } from "~/src/modules/_core/constants/text"

import { useFileSize } from "~/src/hooks/use-file-size"

interface ChosenFileNameProps extends ComponentProps<"span"> {
  readonly file: File
}

export const ChosenFileName = ({ className, file, ...props }: ChosenFileNameProps): JSX.Element => {
  const fileSize = useFileSize()

  return (
    <span className={cn("min-w-0 truncate font-mono text-spec text-muted-foreground", className)} {...props}>
      {file.name}
      {TEXT_SEPARATOR}
      {fileSize(file.size)}
    </span>
  )
}
