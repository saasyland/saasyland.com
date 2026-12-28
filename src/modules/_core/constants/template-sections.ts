import { APP_SLUG, APP_URL } from "~/src/presentation/branding"

const SECTION = {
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

export const TEMPLATE_SECTIONS = {
  COMMENT_MARKER: `<!-- ${APP_SLUG}:issue-template -->`,
  DOCS_URL: `${APP_URL}/docs/conventions/issues-and-pull-requests`,
  ISSUE_FRAGMENT: `fragment templateIssue on Issue {
  body
  issueType { name }
  labels(first: 100) { nodes { name } }
  number
  parent { body issueType { name } labels(first: 100) { nodes { name } } number title }
  title
}`,
  ISSUE_LABEL: {
    BUG: "bug",
    ENHANCEMENT: "enhancement",
    EPIC: "epic",
    INCOMPLETE: "incomplete",
    NEEDS_TRIAGE: "needs-triage",
    STORY: "story",
    TASK: "task",
    UPSTREAM: "upstream",
  },
  ISSUE_TEMPLATE_FILE: {
    BUG: "bug-report.yml",
    EPIC: "epic.yml",
    FEATURE_REQUEST: "feature-request.yml",
    STORY: "story.yml",
    TASK: "task.yml",
    UPSTREAM_BUG: "upstream-bug.yml",
  },
  ISSUE_TYPE: { BUG: "Bug", EPIC: "Epic", STORY: "Story", TASK: "Task" },
  OPENED_ACTION: "opened",
  PREVIEW_PENDING: "CI adds the link here once the preview is ready.",
  PULL_REQUEST_SECTIONS: [
    SECTION.SUMMARY,
    SECTION.RELATED_ISSUE,
    SECTION.PREVIEW,
    SECTION.CHANGES,
    SECTION.TESTING,
    SECTION.PERFORMANCE_RESULTS,
    SECTION.DOCUMENTATION,
    SECTION.HUMAN_REVIEW,
  ],
  SECTION,
} as const
