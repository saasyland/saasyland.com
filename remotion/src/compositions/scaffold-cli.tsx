import { Plate } from "../components/plate"
import { InitTerminal } from "../components/scaffold-cli/init-terminal"
import type { VideoProps } from "../props"

export function ScaffoldCli({ locale, messages }: VideoProps) {
  return (
    <Plate locale={locale} messages={messages}>
      <InitTerminal />
    </Plate>
  )
}
