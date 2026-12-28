import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const POST_EDITOR_FLOWS = [
  {
    feature: FLOW_FEATURE.ADMIN_BLOG,
    id: "admin-blog-list",
    outcome: "/admin/blog lists the published posts with their languages and dates, read from the blog indexes of the build",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-blog.spec.ts",
        title: "the blog list shows every published post with the languages it is written in, its dates and a link to it on the site",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_BLOG,
    id: "admin-blog-write",
    outcome:
      "The admin writes a new post in every language in the editor, saves the draft on the post's own branch and publishes it as a pull request with its changelog entry in every language, through the GitHub App",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-blog-editor.spec.ts",
        title:
          "the admin writes a new post in every language, saves it as a draft on its branch and publishes it as a pull request with its changelog entry",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_BLOG,
    id: "admin-blog-code-refused",
    outcome:
      "A post whose MDX imports a module, runs an expression in braces or uses a component posts may not use is refused with the languages it is in, and nothing is committed",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-blog-editor.spec.ts",
        title: "a post that runs code is refused with the language it is in, and nothing reaches its branch",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_BLOG,
    id: "admin-blog-unsaved-changes",
    outcome:
      "Leaving the post editor, or closing its tab, with changes that are not saved asks first: Keep editing stays with the changes, Discard changes leaves, and an untouched post leaves without asking",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-unsaved-changes.spec.ts",
        title: "the post editor lets the admin leave untouched, and asks before unsaved changes are lost, when the tab closes too",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_BLOG,
    id: "admin-blog-table-address",
    outcome:
      "The table of blog posts that is filtered, sorted and on its second page shows the same rows after a reload, from a link opened in a browser without the saved layout and with the back button",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "admin-blog.spec.ts", title: "the blog posts table keeps its filter, sorting and page in the address" }],
  },
] as const satisfies readonly E2e["flow"][]
