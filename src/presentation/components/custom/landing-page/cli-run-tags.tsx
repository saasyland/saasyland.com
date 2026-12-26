import { CliRunCount } from "~/src/presentation/components/custom/landing-page/cli-run-count"

export const cliRunTags = (modules: number) => ({ counter: () => <CliRunCount value={modules} /> })
