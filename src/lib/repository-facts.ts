import { NONE, STACK_EXTRAS, STACK_MODULES } from "@saasyland/stack"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { NONCE_LENGTH } from "~/src/modules/_core/constants/api"
import { HEX_DIGITS_PER_BYTE } from "~/src/modules/_core/constants/encoding"

import { CHANGELOG_DAYS_PER_PAGE } from "~/src/data/changelog"
import { CLI_TEMPLATE_SUPPORT } from "~/src/data/cli"
import { HEAD_START_HIGH_HOURS, HEAD_START_HOURS, HEAD_START_LOW_HOURS } from "~/src/data/head-start"
import { ADMIN_NAVIGATION } from "~/src/data/navigation"

import { facts } from "~/.source/repository-facts/facts"

const BITS_PER_BYTE = 8

const NONCE_BYTES = NONCE_LENGTH / HEX_DIGITS_PER_BYTE

export const REPOSITORY_FACTS = {
  ...facts,
  adminSections: ADMIN_NAVIGATION.flatMap(({ items }) => items).length,
  changelogDaysPerPage: CHANGELOG_DAYS_PER_PAGE,
  cliExtras: STACK_EXTRAS.length,
  cliGeneratedModules: STACK_MODULES.filter(
    (module) => !("choiceId" in module) || CLI_TEMPLATE_SUPPORT.choices[module.choiceId].some((option) => option !== NONE),
  ).length,
  cliModules: STACK_MODULES.length,
  cliOptionalModules: STACK_MODULES.filter((module) => "choiceId" in module).length,
  headStartHighHours: HEAD_START_HIGH_HOURS,
  headStartHours: HEAD_START_HOURS,
  headStartLowHours: HEAD_START_LOW_HOURS,
  languages: I18N.SUPPORTED_LOCALES.length,
  nonceBits: NONCE_BYTES * BITS_PER_BYTE,
  nonceBytes: NONCE_BYTES,
  nonceHexCharacters: NONCE_LENGTH,
}
