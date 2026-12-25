import type { models } from "@polar-sh/sdk/2026-10"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"

import { DEMO_LEARNER, DEMO_PEOPLE, type DemoPerson, demoId } from "~/e2e/data/demo"

export const EURO: CurrencyCode = "EUR"

export const POUND: CurrencyCode = "GBP"

export interface DemoOrder<Buyer extends Pick<DemoPerson, "name"> = Pick<DemoPerson, "name">> {
  readonly buyer: Buyer
  readonly country: models.Address["country"]
  readonly currency: CurrencyCode
  readonly daysAgo: number
  readonly isRefunded?: boolean
  readonly tier: LicenseTier
}

export const DEMO_LEARNER_ORDER: DemoOrder<DemoPerson> = {
  buyer: DEMO_LEARNER,
  country: "US",
  currency: DEFAULT_CURRENCY_CODE,
  daysAgo: 49,
  tier: LICENSE_TIER.COMPLETE,
}

export const DEMO_ORDERS: readonly DemoOrder<DemoPerson>[] = [
  DEMO_LEARNER_ORDER,
  { buyer: DEMO_PEOPLE.JONAS_WEBER, country: "DE", currency: EURO, daysAgo: 46, tier: LICENSE_TIER.CORE },
  { buyer: DEMO_PEOPLE.LUCAS_MARTIN, country: "FR", currency: EURO, daysAgo: 42, tier: LICENSE_TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.KENJI_SATO, country: "JP", currency: DEFAULT_CURRENCY_CODE, daysAgo: 37, tier: LICENSE_TIER.AGENCY },
  { buyer: DEMO_PEOPLE.CAMILLE_DUBOIS, country: "FR", currency: EURO, daysAgo: 32, tier: LICENSE_TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.HANNAH_SCHMIDT, country: "DE", currency: EURO, daysAgo: 28, tier: LICENSE_TIER.CORE },
  { buyer: DEMO_PEOPLE.WEI_CHEN, country: "SG", currency: DEFAULT_CURRENCY_CODE, daysAgo: 26, tier: LICENSE_TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.DIEGO_FERNANDEZ, country: "ES", currency: EURO, daysAgo: 23, isRefunded: true, tier: LICENSE_TIER.CORE },
  { buyer: DEMO_PEOPLE.EMMA_LARSEN, country: "DK", currency: EURO, daysAgo: 21, tier: LICENSE_TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.NOAH_WILLIAMS, country: "GB", currency: POUND, daysAgo: 16, tier: LICENSE_TIER.CORE },
  { buyer: DEMO_PEOPLE.RAFAEL_COSTA, country: "BR", currency: DEFAULT_CURRENCY_CODE, daysAgo: 12, tier: LICENSE_TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.ARJUN_MEHTA, country: "IN", currency: DEFAULT_CURRENCY_CODE, daysAgo: 8, tier: LICENSE_TIER.CORE },
  { buyer: DEMO_PEOPLE.JULIA_KOWALSKA, country: "PL", currency: EURO, daysAgo: 6, tier: LICENSE_TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.MARCO_BIANCHI, country: "IT", currency: EURO, daysAgo: 4, tier: LICENSE_TIER.AGENCY },
  { buyer: DEMO_PEOPLE.DANIEL_KIM, country: "US", currency: DEFAULT_CURRENCY_CODE, daysAgo: 2, tier: LICENSE_TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.OLIVER_BROWN, country: "GB", currency: POUND, daysAgo: 0, tier: LICENSE_TIER.COMPLETE },
]

export const DEMO_GUEST_ORDERS: readonly DemoOrder[] = [
  { buyer: { name: "Brightline Labs" }, country: "US", currency: DEFAULT_CURRENCY_CODE, daysAgo: 30, tier: LICENSE_TIER.COMPLETE },
  { buyer: { name: "Northwind Studio" }, country: "CA", currency: DEFAULT_CURRENCY_CODE, daysAgo: 9, tier: LICENSE_TIER.AGENCY },
]

export const demoOrderId = ({ buyer: { name }, daysAgo }: DemoOrder): string => demoId(`order:${name}:${String(daysAgo)}`)

export const DEMO_LEARNER_ORDER_ID = demoOrderId(DEMO_LEARNER_ORDER)
