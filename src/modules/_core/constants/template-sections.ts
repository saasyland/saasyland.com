export const TEMPLATE_SECTION = {
  ACCEPTANCE_CRITERIA: "Acceptance criteria",
  ACTUAL_RESULT: "Actual result",
  BACKGROUND: "Background",
  BUSINESS_VALUE: "Business value",
  CHANGES: "Changes",
  DEPENDENCIES: "Dependencies",
  DEPENDENCIES_AND_RISKS: "Dependencies and risks",
  DOCUMENTATION: "Documentation",
  ENVIRONMENT: "Environment",
  EVIDENCE: "Evidence",
  EXPECTED_RESULT: "Expected result",
  HUMAN_REVIEW: "Human review",
  IMPACT: "Impact",
  OBJECTIVE: "Objective",
  OUT_OF_SCOPE: "Out of scope",
  PERFORMANCE_RESULTS: "Performance results",
  PREVIEW: "Preview",
  PROBLEM: "Problem",
  PROPOSAL: "Proposal",
  PULL_REQUESTS_AND_PREVIEWS: "Pull requests and previews",
  PULL_REQUEST_AND_PREVIEW: "Pull request and preview",
  RATIONALE: "Rationale",
  RELATED_ISSUE: "Related issue",
  REPRODUCTION: "Reproduction",
  SCOPE: "Scope",
  SCOPE_OF_WORK: "Scope of work",
  STATUS: "Status",
  STEPS_TO_REPRODUCE: "Steps to reproduce",
  SUCCESS_METRICS: "Success metrics",
  SUMMARY: "Summary",
  TECHNICAL_NOTES: "Technical notes",
  TESTING: "Testing",
  UPSTREAM_ISSUE: "Upstream issue",
  UPSTREAM_PULL_REQUEST: "Upstream pull request",
  USER_STORY: "User story",
  WORKAROUND: "Workaround",
} as const

export const ISSUE_TYPE = { BUG: "Bug", EPIC: "Epic", STORY: "Story", TASK: "Task" } as const

export const ISSUE_LABEL = {
  BUG: "bug",
  ENHANCEMENT: "enhancement",
  EPIC: "epic",
  INCOMPLETE: "incomplete",
  NEEDS_TRIAGE: "needs-triage",
  STORY: "story",
  TASK: "task",
  UPSTREAM: "upstream",
} as const

export const ISSUE_TEMPLATE_FILE = {
  BUG: "bug-report.yml",
  EPIC: "epic.yml",
  FEATURE_REQUEST: "feature-request.yml",
  STORY: "story.yml",
  TASK: "task.yml",
  UPSTREAM_BUG: "upstream-bug.yml",
} as const

export interface IssueTemplate {
  readonly acceptedSections?: readonly string[]
  readonly file: string
  readonly label: string
  readonly otherLabels: readonly string[]
  readonly parent?: string
  readonly sections: readonly string[]
  readonly type?: string
}

export const ISSUE_TEMPLATES: Readonly<Record<keyof typeof ISSUE_TEMPLATE_FILE, IssueTemplate>> = {
  BUG: {
    acceptedSections: [TEMPLATE_SECTION.PULL_REQUEST_AND_PREVIEW],
    file: ISSUE_TEMPLATE_FILE.BUG,
    label: ISSUE_LABEL.BUG,
    otherLabels: [ISSUE_LABEL.NEEDS_TRIAGE],
    sections: [
      TEMPLATE_SECTION.SUMMARY,
      TEMPLATE_SECTION.STEPS_TO_REPRODUCE,
      TEMPLATE_SECTION.EXPECTED_RESULT,
      TEMPLATE_SECTION.ACTUAL_RESULT,
      TEMPLATE_SECTION.ENVIRONMENT,
      TEMPLATE_SECTION.IMPACT,
      TEMPLATE_SECTION.EVIDENCE,
    ],
    type: ISSUE_TYPE.BUG,
  },
  EPIC: {
    file: ISSUE_TEMPLATE_FILE.EPIC,
    label: ISSUE_LABEL.EPIC,
    otherLabels: [],
    sections: [
      TEMPLATE_SECTION.OBJECTIVE,
      TEMPLATE_SECTION.BUSINESS_VALUE,
      TEMPLATE_SECTION.SUCCESS_METRICS,
      TEMPLATE_SECTION.SCOPE,
      TEMPLATE_SECTION.OUT_OF_SCOPE,
      TEMPLATE_SECTION.DEPENDENCIES_AND_RISKS,
      TEMPLATE_SECTION.PULL_REQUESTS_AND_PREVIEWS,
    ],
    type: ISSUE_TYPE.EPIC,
  },
  FEATURE_REQUEST: {
    file: ISSUE_TEMPLATE_FILE.FEATURE_REQUEST,
    label: ISSUE_LABEL.ENHANCEMENT,
    otherLabels: [ISSUE_LABEL.NEEDS_TRIAGE],
    sections: [TEMPLATE_SECTION.PROBLEM, TEMPLATE_SECTION.PROPOSAL],
  },
  STORY: {
    file: ISSUE_TEMPLATE_FILE.STORY,
    label: ISSUE_LABEL.STORY,
    otherLabels: [],
    parent: ISSUE_TYPE.EPIC,
    sections: [
      TEMPLATE_SECTION.USER_STORY,
      TEMPLATE_SECTION.BACKGROUND,
      TEMPLATE_SECTION.ACCEPTANCE_CRITERIA,
      TEMPLATE_SECTION.OUT_OF_SCOPE,
      TEMPLATE_SECTION.DEPENDENCIES,
      TEMPLATE_SECTION.TECHNICAL_NOTES,
      TEMPLATE_SECTION.HUMAN_REVIEW,
      TEMPLATE_SECTION.PULL_REQUEST_AND_PREVIEW,
    ],
    type: ISSUE_TYPE.STORY,
  },
  TASK: {
    file: ISSUE_TEMPLATE_FILE.TASK,
    label: ISSUE_LABEL.TASK,
    otherLabels: [],
    parent: ISSUE_TYPE.STORY,
    sections: [
      TEMPLATE_SECTION.SUMMARY,
      TEMPLATE_SECTION.RATIONALE,
      TEMPLATE_SECTION.SCOPE_OF_WORK,
      TEMPLATE_SECTION.ACCEPTANCE_CRITERIA,
      TEMPLATE_SECTION.OUT_OF_SCOPE,
      TEMPLATE_SECTION.DEPENDENCIES,
      TEMPLATE_SECTION.HUMAN_REVIEW,
      TEMPLATE_SECTION.PULL_REQUEST_AND_PREVIEW,
    ],
    type: ISSUE_TYPE.TASK,
  },
  UPSTREAM_BUG: {
    file: ISSUE_TEMPLATE_FILE.UPSTREAM_BUG,
    label: ISSUE_LABEL.UPSTREAM,
    otherLabels: [ISSUE_LABEL.TASK],
    parent: ISSUE_TYPE.STORY,
    sections: [
      TEMPLATE_SECTION.SUMMARY,
      TEMPLATE_SECTION.UPSTREAM_ISSUE,
      TEMPLATE_SECTION.UPSTREAM_PULL_REQUEST,
      TEMPLATE_SECTION.REPRODUCTION,
      TEMPLATE_SECTION.STATUS,
      TEMPLATE_SECTION.WORKAROUND,
      TEMPLATE_SECTION.ACCEPTANCE_CRITERIA,
    ],
    type: ISSUE_TYPE.TASK,
  },
}

export const PULL_REQUEST_SECTIONS = [
  TEMPLATE_SECTION.SUMMARY,
  TEMPLATE_SECTION.RELATED_ISSUE,
  TEMPLATE_SECTION.PREVIEW,
  TEMPLATE_SECTION.CHANGES,
  TEMPLATE_SECTION.TESTING,
  TEMPLATE_SECTION.PERFORMANCE_RESULTS,
  TEMPLATE_SECTION.DOCUMENTATION,
  TEMPLATE_SECTION.HUMAN_REVIEW,
] as const

export const PREVIEW_PENDING = "CI adds the link here once the preview is ready."
