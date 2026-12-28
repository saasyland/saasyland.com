import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { LICENSE } from "~/src/modules/license/license.constants"

import { DEMO_LEARNER, DEMO_PEOPLE, demoId } from "~/e2e/data/demo"
import type { E2e } from "~/e2e/e2e.types"

export const DEMO_LEARNER_ORDER: E2e["demoOrder"] = {
  buyer: DEMO_LEARNER,
  country: "US",
  currency: DEFAULT_CURRENCY.CODE,
  daysAgo: 49,
  tier: LICENSE.TIER.COMPLETE,
}

export const DEMO_ORDERS: readonly E2e["demoOrder"][] = [
  DEMO_LEARNER_ORDER,
  { buyer: DEMO_PEOPLE.JONAS_WEBER, country: "DE", currency: TESTING.CURRENCY.EURO, daysAgo: 46, tier: LICENSE.TIER.CORE },
  { buyer: DEMO_PEOPLE.LUCAS_MARTIN, country: "FR", currency: TESTING.CURRENCY.EURO, daysAgo: 42, tier: LICENSE.TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.KENJI_SATO, country: "JP", currency: DEFAULT_CURRENCY.CODE, daysAgo: 37, tier: LICENSE.TIER.AGENCY },
  { buyer: DEMO_PEOPLE.CAMILLE_DUBOIS, country: "FR", currency: TESTING.CURRENCY.EURO, daysAgo: 32, tier: LICENSE.TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.HANNAH_SCHMIDT, country: "DE", currency: TESTING.CURRENCY.EURO, daysAgo: 28, tier: LICENSE.TIER.CORE },
  { buyer: DEMO_PEOPLE.WEI_CHEN, country: "SG", currency: DEFAULT_CURRENCY.CODE, daysAgo: 26, tier: LICENSE.TIER.COMPLETE },
  {
    buyer: DEMO_PEOPLE.DIEGO_FERNANDEZ,
    country: "ES",
    currency: TESTING.CURRENCY.EURO,
    daysAgo: 23,
    isRefunded: true,
    tier: LICENSE.TIER.CORE,
  },
  { buyer: DEMO_PEOPLE.EMMA_LARSEN, country: "DK", currency: TESTING.CURRENCY.EURO, daysAgo: 21, tier: LICENSE.TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.NOAH_WILLIAMS, country: "GB", currency: TESTING.CURRENCY.POUND, daysAgo: 16, tier: LICENSE.TIER.CORE },
  { buyer: DEMO_PEOPLE.RAFAEL_COSTA, country: "BR", currency: DEFAULT_CURRENCY.CODE, daysAgo: 12, tier: LICENSE.TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.ARJUN_MEHTA, country: "IN", currency: DEFAULT_CURRENCY.CODE, daysAgo: 8, tier: LICENSE.TIER.CORE },
  { buyer: DEMO_PEOPLE.JULIA_KOWALSKA, country: "PL", currency: TESTING.CURRENCY.EURO, daysAgo: 6, tier: LICENSE.TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.MARCO_BIANCHI, country: "IT", currency: TESTING.CURRENCY.EURO, daysAgo: 4, tier: LICENSE.TIER.AGENCY },
  { buyer: DEMO_PEOPLE.DANIEL_KIM, country: "US", currency: DEFAULT_CURRENCY.CODE, daysAgo: 2, tier: LICENSE.TIER.COMPLETE },
  { buyer: DEMO_PEOPLE.OLIVER_BROWN, country: "GB", currency: TESTING.CURRENCY.POUND, daysAgo: 0, tier: LICENSE.TIER.COMPLETE },
]

export const DEMO_GUEST_ORDERS: readonly E2e["demoGuestOrder"][] = [
  { buyer: { name: "Brightline Labs" }, country: "US", currency: DEFAULT_CURRENCY.CODE, daysAgo: 30, tier: LICENSE.TIER.COMPLETE },
  { buyer: { name: "Northwind Studio" }, country: "CA", currency: DEFAULT_CURRENCY.CODE, daysAgo: 9, tier: LICENSE.TIER.AGENCY },
]

export const demoOrderId = ({ buyer: { name }, daysAgo }: E2e["demoGuestOrder"]): string => demoId(`order:${name}:${daysAgo}`)

export const DEMO_LEARNER_ORDER_ID = demoOrderId(DEMO_LEARNER_ORDER)
