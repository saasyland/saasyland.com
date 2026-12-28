import { GITHUB } from "./github.constants.ts"

export const openPullRequestOf = (ref: string): string | undefined => GITHUB.PULL_REQUEST.REF.exec(ref)?.groups?.["number"]

export const queuedPullRequestOf = (ref: string): string | undefined => GITHUB.MERGE_GROUP_REF.exec(ref)?.groups?.["number"]
