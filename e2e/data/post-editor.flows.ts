import { FLOW_FEATURE, FLOW_STATUS, type Flow } from "./flows"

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
      "An admin who leaves a post with unsaved changes is asked first, keeps the changes by staying, and leaves only after discarding them",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-blog-editor.spec.ts",
        title: "the admin is asked before leaving a post with unsaved changes, keeps editing it, and can leave it after discarding them",
      },
    ],
  },
] as const satisfies readonly Flow[]
