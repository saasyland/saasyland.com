import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Copy, Download } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"

import { copyText } from "~/src/lib/browser/copy-text"

import { AnchorButton, Button } from "~/src/presentation/components/shadcn/button"

import { APP_NAME, APP_SLUG } from "~/src/presentation/branding"

const FILE_NAME = `${APP_SLUG}-backup-codes.txt`

interface BackupCodesProps extends Pick<TwoFactor["setup"], "backupCodes"> {
  readonly onDone: () => void
}

export const BackupCodes = ({ backupCodes, onDone }: BackupCodesProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")

  const email = useSuspenseQuery(getCurrentSessionQuery).data?.user.email ?? ""

  const file = [t("backupCodesFile", { appName: APP_NAME, email }), "", ...backupCodes, ""].join("\n")

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-md border border-border bg-muted/40 px-4 py-3 font-mono text-sm tracking-wide text-foreground">
        {backupCodes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <Button
          className="w-full"
          onPress={() => {
            void copyText({ copied: t("codesCopied"), failed: t("copyFailed"), text: backupCodes.join("\n") })
          }}
          variant="outline"
        >
          <Copy aria-hidden />
          {t("copyCodes")}
        </Button>
        <AnchorButton
          className="w-full"
          download={FILE_NAME}
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(file)}`}
          variant="outline"
        >
          <Download aria-hidden />
          {t("downloadCodes")}
        </AnchorButton>
      </div>
      <Button className="h-10 w-full" onPress={onDone}>
        {t("saved")}
      </Button>
    </div>
  )
}
