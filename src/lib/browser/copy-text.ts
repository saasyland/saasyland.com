import { toast } from "sonner"

import { attemptAsync } from "~/src/lib/errors/result"

export const copyText = async ({
  copied,
  failed,
  text,
}: {
  readonly copied: string
  readonly failed: string
  readonly text: string
}): Promise<boolean> => {
  const written = await attemptAsync(() => navigator.clipboard.writeText(text))

  if (written.ok) {
    toast.success(copied)

    return true
  }

  toast.error(failed)

  return false
}
