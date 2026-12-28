import type { Remotion } from "../remotion.types"
import { Plate } from "../components/plate"
import { InitTerminal } from "../components/scaffold-cli/init-terminal"

export function ScaffoldCli({ locale, messages }: Remotion["videoProps"]) {
  return (
    <Plate locale={locale} messages={messages}>
      <InitTerminal />
    </Plate>
  )
}
