import type { JSX } from "react"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { useFormat } from "~/src/hooks/intl/use-format"

export const ActivationLimit = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
  const format = useFormat()

  return <>{format.number(LICENSE.ACTIVATION_LIMITS[tier])}</>
}
