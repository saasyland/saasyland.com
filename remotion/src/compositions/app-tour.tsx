import { AdminConsole } from "../components/app-tour/admin-console"
import { Plate } from "../components/plate"
import type { VideoProps } from "../props"

export function AppTour({ locale, messages }: VideoProps) {
  return (
    <Plate hasSeam={false} locale={locale} messages={messages}>
      <AdminConsole />
    </Plate>
  )
}
