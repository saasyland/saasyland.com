import { CI_PROVIDER, CI_PROVIDERS, CI_REPOSITORY_VARIABLE } from "@saasyland/stack/api"
import { CLI_VARIABLE, CREDENTIALS_STORE, EXIT_CODE, TESTED_STACKS } from "@saasyland/stack/cli"

import { CLI } from "~/src/modules/_core/constants/cli"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { LICENSE } from "~/src/modules/license/license.constants"

import { cliCommand } from "~/src/lib/cli/cli"
import { fileModeText } from "~/src/lib/docs/repository-facts"

export const CLI_FACTS = {
  billingGeneration: CLI.BILLING_GENERATION,
  cliActivate: cliCommand(CLI.COMMAND.ACTIVATE),
  cliApiBodyMaxBytes: LICENSE.API.BODY_MAX_BYTES,
  cliApiRetryAfterSeconds: LICENSE.API.RETRY_AFTER_SECONDS,
  cliApiUrlVariable: CLI_VARIABLE.API_URL,
  cliBundleBinding: LICENSE.BUNDLE.BINDING,
  cliBundleContentType: LICENSE.BUNDLE.CONTENT_TYPE,
  cliBundleDigestMetadata: LICENSE.BUNDLE.METADATA.SHA256,
  cliBundleKey: `<version>${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`,
  cliBundleUrlPath: `${STATIC_FILES.PATH_PREFIX.BUNDLE}/<expiry>.<signature>/<version>${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`,
  cliCiProviders: CI_PROVIDERS.filter(({ id }) => id !== CI_PROVIDER.CUSTOM).map(({ id }) => id),
  cliCiRepositoryVariable: CI_REPOSITORY_VARIABLE,
  cliCredentialsFile: CREDENTIALS_STORE.FILE,
  cliCredentialsFileMode: fileModeText(CREDENTIALS_STORE.FILE_MODE),
  cliCredentialsLinuxFallback: CREDENTIALS_STORE.DIRECTORY.LINUX_FALLBACK,
  cliDeactivate: cliCommand(CLI.COMMAND.DEACTIVATE),
  cliExec: CLI.RELEASE.EXEC,
  cliExitCancelled: EXIT_CODE.CANCELLED,
  cliExitFailure: EXIT_CODE.FAILURE,
  cliExitNoPermission: EXIT_CODE.NO_PERMISSION,
  cliExitNotAvailable: EXIT_CODE.NOT_AVAILABLE,
  cliExitProtocol: EXIT_CODE.PROTOCOL,
  cliExitSuccess: EXIT_CODE.SUCCESS,
  cliExitTemporaryFailure: EXIT_CODE.TEMPORARY_FAILURE,
  cliExitUsage: EXIT_CODE.USAGE,
  cliInit: cliCommand(CLI.COMMAND.INIT),
  cliInitCommand: CLI.LINE.INIT.command,
  cliLicenseCommands: CLI.KEY_LINES.map(({ command }) => command),
  cliLicenseKeyVariable: CLI_VARIABLE.LICENSE_KEY,
  cliLocaleVariable: CLI_VARIABLE.LOCALE,
  cliPackageSpec: CLI.RELEASE.SPEC,
  cliReleaseChannel: CLI.RELEASE.CHANNEL,
  cliSetupCommands: CLI.SETUP_LINES.map(({ command }) => command),
  cliStatus: cliCommand(CLI.COMMAND.STATUS),
  cliTestedStacks: Object.keys(TESTED_STACKS).length,
  cliWhoami: cliCommand(CLI.COMMAND.WHOAMI),
  scaffoldTarget: `${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`,
}
