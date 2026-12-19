import { CliRunCount } from "~/src/presentation/components/custom/landing-page/components/cli-run-count"

export const cliRunTags = (modules: number) => ({ counter: () => <CliRunCount value={modules} /> })
