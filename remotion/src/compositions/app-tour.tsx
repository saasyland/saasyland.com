import type { Remotion } from "../remotion.types"
import { AdminConsole } from "../components/app-tour/admin-console"
import { Plate } from "../components/plate"

export function AppTour({ locale, messages }: Remotion["videoProps"]) {
  return (
    <Plate hasSeam={false} locale={locale} messages={messages}>
      <AdminConsole />
    </Plate>
  )
}
