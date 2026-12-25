import { v5 } from "uuid"

import { ROLE_CODES, type Role } from "~/src/integrations/better-auth/auth.access"

import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

export type DemoSeed = (now: number) => Promise<string>

interface DemoPersonFacts {
  readonly daysAgo: number
  readonly isVerified?: boolean
  readonly name: string
  readonly role?: Role
}

export interface DemoPerson {
  readonly daysAgo: number
  readonly email: string
  readonly id: string
  readonly isVerified: boolean
  readonly name: string
  readonly role: Role
}

export const DEMO_TEST_PATH = "/__test/demo"

const DEMO_ID_NAMESPACE = "5b0e7c3a-2f4d-4e8b-9a61-7d3c2b1e0f95"

const DEMO_EMAIL_DOMAIN = "example.com"

const MARKS = /\p{M}/gu

const NOT_A_NAME_LETTER = /[^a-z ]/gu

const SPACES = /\s+/u

export const demoId = (name: string): string => v5(name, DEMO_ID_NAMESPACE)

export const daysBefore = ({ days, now }: { readonly days: number; readonly now: number }): Date =>
  new Date(now - days * MILLISECONDS_PER_DAY)

export const demoEmail = (name: string): string =>
  `${name.normalize("NFD").replaceAll(MARKS, "").toLowerCase().replaceAll(NOT_A_NAME_LETTER, "").trim().split(SPACES).join(".")}@${DEMO_EMAIL_DOMAIN}`

const person = ({ daysAgo, isVerified = true, name, role = ROLE_CODES.CUSTOMER }: DemoPersonFacts): DemoPerson => {
  const email = demoEmail(name)

  return { daysAgo, email, id: demoId(email), isVerified, name, role }
}

export const DEMO_PEOPLE = {
  AISHA_OKAFOR: person({ daysAgo: 45, name: "Aisha Okafor" }),
  ALEX_MORGAN: person({ daysAgo: 56, name: "Alex Morgan", role: ROLE_CODES.ADMIN }),
  AMARA_MENSAH: person({ daysAgo: 15, name: "Amara Mensah" }),
  ARJUN_MEHTA: person({ daysAgo: 8, name: "Arjun Mehta" }),
  CAMILLE_DUBOIS: person({ daysAgo: 33, name: "Camille Dubois" }),
  CHLOE_BERNARD: person({ daysAgo: 10, name: "Chloé Bernard" }),
  DANIEL_KIM: person({ daysAgo: 2, name: "Daniel Kim" }),
  DIEGO_FERNANDEZ: person({ daysAgo: 24, name: "Diego Fernández" }),
  EMMA_LARSEN: person({ daysAgo: 22, name: "Emma Larsen" }),
  HANNAH_SCHMIDT: person({ daysAgo: 29, name: "Hannah Schmidt" }),
  INES_MOREAU: person({ daysAgo: 1, isVerified: false, name: "Inès Moreau" }),
  JONAS_WEBER: person({ daysAgo: 47, name: "Jonas Weber" }),
  JULIA_KOWALSKA: person({ daysAgo: 7, name: "Julia Kowalska" }),
  KENJI_SATO: person({ daysAgo: 38, name: "Kenji Sato" }),
  LENA_FISCHER: person({ daysAgo: 14, name: "Lena Fischer" }),
  LIAM_OBRIEN: person({ daysAgo: 34, name: "Liam O'Brien" }),
  LUCAS_MARTIN: person({ daysAgo: 43, name: "Lucas Martin" }),
  MARCO_BIANCHI: person({ daysAgo: 7, name: "Marco Bianchi" }),
  MATEO_GARCIA: person({ daysAgo: 31, name: "Mateo García" }),
  MAYA_CHEN: person({ daysAgo: 50, name: "Maya Chen" }),
  NOAH_WILLIAMS: person({ daysAgo: 17, name: "Noah Williams" }),
  OLENA_KOVALENKO: person({ daysAgo: 26, name: "Olena Kovalenko" }),
  OLIVER_BROWN: person({ daysAgo: 0, name: "Oliver Brown" }),
  PRIYA_RAMAN: person({ daysAgo: 54, name: "Priya Raman", role: ROLE_CODES.EDITOR }),
  RAFAEL_COSTA: person({ daysAgo: 14, name: "Rafael Costa" }),
  SARA_LINDQVIST: person({ daysAgo: 4, isVerified: false, name: "Sara Lindqvist" }),
  SOFIA_ROSSI: person({ daysAgo: 40, name: "Sofia Rossi" }),
  TOMAS_SILVA: person({ daysAgo: 21, name: "Tomás Silva" }),
  WEI_CHEN: person({ daysAgo: 27, name: "Wei Chen" }),
  YUKI_TANAKA: person({ daysAgo: 19, name: "Yuki Tanaka" }),
  ZOFIA_NOWAK: person({ daysAgo: 36, name: "Zofia Nowak" }),
} as const satisfies Readonly<Record<string, DemoPerson>>

export const DEMO_ADMIN = DEMO_PEOPLE.ALEX_MORGAN

export const DEMO_LEARNER = DEMO_PEOPLE.MAYA_CHEN
