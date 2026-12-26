import type { JSX } from "react"

import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { AnchorButton } from "~/src/presentation/components/shadcn/button/anchor-button"

export const MaterialTitle = ({ attachment }: { readonly attachment: Lesson["attachment"] }): JSX.Element => {
  const { href = "", title } = attachment

  if (href === "") {
    return <span className="text-body-sm text-muted-foreground">{title}</span>
  }

  return (
    <AnchorButton
      className="h-auto p-0 text-body-sm"
      download={attachment.kind === LESSON_ATTACHMENT_KIND.FILE && attachment.fileName}
      href={href}
      variant="link"
    >
      {title}
    </AnchorButton>
  )
}
