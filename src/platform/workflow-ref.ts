const PULL_REQUEST_REF = /^refs\/pull\/(?<number>[1-9]\d*)\/merge$/u
const MERGE_GROUP_REF = /^refs\/heads\/gh-readonly-queue\/main\/pr-(?<number>[1-9]\d*)-[\da-f]+$/u

export const openPullRequestOf = (ref: string): string | undefined => PULL_REQUEST_REF.exec(ref)?.groups?.["number"]

export const queuedPullRequestOf = (ref: string): string | undefined => MERGE_GROUP_REF.exec(ref)?.groups?.["number"]
