export const SECURITY_RESPONSE_WORKING_DAYS = {
  ACKNOWLEDGE: 3,
  ASSESS: 10,
} as const

export const SECURITY_TXT_EXPIRES = "2027-11-01T00:00:00.000Z"

export const SECURITY_TXT_LANGUAGES: readonly string[] = ["en", "pl"]

export const SECURITY_TXT_FIELD = {
  CANONICAL: "Canonical",
  CONTACT: "Contact",
  EXPIRES: "Expires",
  POLICY: "Policy",
  PREFERRED_LANGUAGES: "Preferred-Languages",
} as const
