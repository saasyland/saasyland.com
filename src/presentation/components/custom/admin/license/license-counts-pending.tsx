import type { JSX } from "react"

import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { PanelCardPending } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"

export const LicenseCountsPending = (): JSX.Element => <PanelCardPending hasAction={false} rows={LICENSE_TIERS.length} />
