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
    outcome: "The admin writes and publishes a post, and it appears on /blog",
    reason: "There is no post editor; posts are MDX files in content/blog.",
    status: FLOW_STATUS.TO_BUILD,
  },
] as const satisfies readonly Flow[]
