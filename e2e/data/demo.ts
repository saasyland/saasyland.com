import { v5 } from "uuid"

import { ROLE_CODES, type Role } from "~/src/integrations/better-auth/auth.roles"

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

export const DEMO_ADMIN = person({ daysAgo: 56, name: "Alex Morgan", role: ROLE_CODES.ADMIN })

export const DEMO_LEARNER = person({ daysAgo: 50, name: "Maya Chen" })

export const DEMO_PEOPLE: readonly DemoPerson[] = [
  DEMO_ADMIN,
  person({ daysAgo: 54, name: "Priya Raman", role: ROLE_CODES.EDITOR }),
  DEMO_LEARNER,
  person({ daysAgo: 47, name: "Jonas Weber" }),
  person({ daysAgo: 45, name: "Aisha Okafor" }),
  person({ daysAgo: 43, name: "Lucas Martin" }),
  person({ daysAgo: 40, name: "Sofia Rossi" }),
  person({ daysAgo: 38, name: "Kenji Sato" }),
  person({ daysAgo: 36, name: "Zofia Nowak" }),
  person({ daysAgo: 34, name: "Liam O'Brien" }),
  person({ daysAgo: 33, name: "Camille Dubois" }),
  person({ daysAgo: 31, name: "Mateo García" }),
  person({ daysAgo: 29, name: "Hannah Schmidt" }),
  person({ daysAgo: 27, name: "Wei Chen" }),
  person({ daysAgo: 26, name: "Olena Kovalenko" }),
  person({ daysAgo: 24, name: "Diego Fernández" }),
  person({ daysAgo: 22, name: "Emma Larsen" }),
  person({ daysAgo: 21, name: "Tomás Silva" }),
  person({ daysAgo: 19, name: "Yuki Tanaka" }),
  person({ daysAgo: 17, name: "Noah Williams" }),
  person({ daysAgo: 15, name: "Amara Mensah" }),
  person({ daysAgo: 14, name: "Lena Fischer" }),
  person({ daysAgo: 14, name: "Rafael Costa" }),
  person({ daysAgo: 10, name: "Chloé Bernard" }),
  person({ daysAgo: 8, name: "Arjun Mehta" }),
  person({ daysAgo: 7, name: "Julia Kowalska" }),
  person({ daysAgo: 7, name: "Marco Bianchi" }),
  person({ daysAgo: 4, isVerified: false, name: "Sara Lindqvist" }),
  person({ daysAgo: 2, name: "Daniel Kim" }),
  person({ daysAgo: 1, isVerified: false, name: "Inès Moreau" }),
  person({ daysAgo: 0, name: "Oliver Brown" }),
]

export const demoPerson = (name: string): DemoPerson => {
  const found = DEMO_PEOPLE.find((candidate) => candidate.name === name)

  if (found === undefined) {
    throw new Error(`${name} is not one of the demo people`)
  }

  return found
}
