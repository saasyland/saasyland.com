import type { JSX } from "react"

import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { useFileSize } from "~/src/hooks/intl/use-file-size"

export const MaterialSize = ({ attachment }: { readonly attachment: Lesson["attachment"] }): JSX.Element | undefined => {
  const fileSize = useFileSize()

  if (attachment.kind === LESSON_ATTACHMENT.KIND.LINK) {
    return
  }

  return <span className="text-spec text-muted-foreground tabular-nums">{fileSize(attachment.sizeBytes)}</span>
}
