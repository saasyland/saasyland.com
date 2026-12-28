import { NONE, STACK_EXTRAS, STACK_MODULES } from "@saasyland/stack"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { CLI } from "~/src/modules/_core/constants/cli"
import { ENCODING } from "~/src/modules/_core/constants/encoding"
import { SECURITY } from "~/src/modules/_core/constants/security"
import { headStartHours } from "~/src/modules/_core/utils/head-start"

import { facts } from "~/.source/repository-facts/facts"

export const REPOSITORY_FACTS = {
  ...facts,
  ...headStartHours(),
  adminSections: ADMIN_NAVIGATION.GROUPS.flatMap(({ items }) => items).length,
  changelogDaysPerPage: FUMADOCS.CHANGELOG.DAYS_PER_PAGE,
  cliExtras: STACK_EXTRAS.length,
  cliGeneratedModules: STACK_MODULES.filter(
    (module) => !("choiceId" in module) || CLI.TEMPLATE_SUPPORT.choices[module.choiceId].some((option) => option !== NONE),
  ).length,
  cliModules: STACK_MODULES.length,
  cliOptionalModules: STACK_MODULES.filter((module) => "choiceId" in module).length,
  languages: I18N.SUPPORTED_LOCALES.length,
  nonceBits: SECURITY.NONCE_LENGTH * ENCODING.BITS_PER_HEX_DIGIT,
  nonceBytes: SECURITY.NONCE_LENGTH / ENCODING.HEX_DIGITS_PER_BYTE,
  nonceHexCharacters: SECURITY.NONCE_LENGTH,
}
