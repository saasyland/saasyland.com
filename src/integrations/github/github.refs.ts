import { GITHUB_MERGE_GROUP_REF, GITHUB_PULL_REQUEST_REF } from "./github.constants.ts"

export const openPullRequestOf = (ref: string): string | undefined => GITHUB_PULL_REQUEST_REF.exec(ref)?.groups?.["number"]

export const queuedPullRequestOf = (ref: string): string | undefined => GITHUB_MERGE_GROUP_REF.exec(ref)?.groups?.["number"]
