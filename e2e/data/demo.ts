import { v5 } from "uuid"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import type { User } from "~/src/modules/user/user.types"

export const DEMO_TEST_PATH = "/__test/demo"

const DEMO_ID_NAMESPACE = "5b0e7c3a-2f4d-4e8b-9a61-7d3c2b1e0f95"

const DEMO_EMAIL_DOMAIN = "example.com"

const MARKS = /\p{M}/gu

const NOT_A_NAME_LETTER = /[^a-z ]/gu

const SPACES = /\s+/u

export const demoId = (name: string): string => v5(name, DEMO_ID_NAMESPACE)

export const daysBefore = ({ days, now }: { readonly days: number; readonly now: number }): Date =>
  new Date(now - days * TIME.MILLISECONDS_PER_DAY)

export const demoEmail = (name: string): string =>
  `${name.normalize("NFD").replaceAll(MARKS, "").toLowerCase().replaceAll(NOT_A_NAME_LETTER, "").trim().split(SPACES).join(".")}@${DEMO_EMAIL_DOMAIN}`

const person = ({
  daysAgo,
  emailVerified = true,
  name,
  role = AUTH.ROLE.CUSTOMER,
}: Pick<User["insert"], "emailVerified" | "name" | "role"> & { readonly daysAgo: number }) => {
  const email = demoEmail(name)

  return { daysAgo, email, emailVerified, id: demoId(email), name, role }
}

export const DEMO_PEOPLE = {
  AISHA_OKAFOR: person({ daysAgo: 45, name: "Aisha Okafor" }),
  ALEX_MORGAN: person({ daysAgo: 56, name: "Alex Morgan", role: AUTH.ROLE.ADMIN }),
  AMARA_MENSAH: person({ daysAgo: 15, name: "Amara Mensah" }),
  ARJUN_MEHTA: person({ daysAgo: 8, name: "Arjun Mehta" }),
  CAMILLE_DUBOIS: person({ daysAgo: 33, name: "Camille Dubois" }),
  CHLOE_BERNARD: person({ daysAgo: 10, name: "Chloé Bernard" }),
  DANIEL_KIM: person({ daysAgo: 2, name: "Daniel Kim" }),
  DIEGO_FERNANDEZ: person({ daysAgo: 24, name: "Diego Fernández" }),
  EMMA_LARSEN: person({ daysAgo: 22, name: "Emma Larsen" }),
  HANNAH_SCHMIDT: person({ daysAgo: 29, name: "Hannah Schmidt" }),
  INES_MOREAU: person({ daysAgo: 1, emailVerified: false, name: "Inès Moreau" }),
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
  PRIYA_RAMAN: person({ daysAgo: 54, name: "Priya Raman", role: AUTH.ROLE.EDITOR }),
  RAFAEL_COSTA: person({ daysAgo: 14, name: "Rafael Costa" }),
  SARA_LINDQVIST: person({ daysAgo: 4, emailVerified: false, name: "Sara Lindqvist" }),
  SOFIA_ROSSI: person({ daysAgo: 40, name: "Sofia Rossi" }),
  TOMAS_SILVA: person({ daysAgo: 21, name: "Tomás Silva" }),
  WEI_CHEN: person({ daysAgo: 27, name: "Wei Chen" }),
  YUKI_TANAKA: person({ daysAgo: 19, name: "Yuki Tanaka" }),
  ZOFIA_NOWAK: person({ daysAgo: 36, name: "Zofia Nowak" }),
} as const

export const DEMO_ADMIN = DEMO_PEOPLE.ALEX_MORGAN

export const DEMO_LEARNER = DEMO_PEOPLE.MAYA_CHEN
