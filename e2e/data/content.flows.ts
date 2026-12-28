import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const CONTENT_FLOWS = [
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-navigation",
    outcome: "The docs follow a sidebar link through the router before the page's MDX has loaded and render the next page",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content.spec.ts",
        title: "documentation loads MDX and follows a sidebar link through the router before the page's MDX has loaded",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-phone-contents",
    outcome:
      "On a phone, the table of contents at the top of a docs page opens on a tap, also before the page has hydrated and with JavaScript turned off, its links lead to their headings, and the next page shows it closed",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content.spec.ts",
        title:
          "the table of contents at the top of a docs page on a phone › opens with JavaScript turned off, and its links lead to their headings",
      },
      {
        spec: "content.spec.ts",
        title:
          "the table of contents at the top of a docs page on a phone › opens on a tap before the page has hydrated, stays open once it has, and starts closed on the next page",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-heading-links",
    outcome:
      "The link beside a docs heading leads to the heading with JavaScript turned off, and copies the heading's address once the page has hydrated",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "content.spec.ts", title: "a heading's copy link leads to its heading with JavaScript turned off" },
      { spec: "content.spec.ts", title: "a heading's copy link copies the heading's address once the page has hydrated, and leads to it" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-markdown",
    outcome:
      "An agent reads any docs page of any language as Markdown at its address with .md added, kept out of search results, and finds every English page in llms.txt and llms-full.txt",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content-seo.spec.ts",
        title: "serves a docs page as Markdown for agents, kept out of search results, and points its HTML at it",
      },
      {
        spec: "content-seo.spec.ts",
        title: "writes every docs page of every locale as Markdown, and lists the English ones in llms.txt and llms-full.txt",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-page-actions",
    outcome:
      "A docs page links its Markdown file, and its Open menu opens it in ChatGPT or Claude with a prompt in its language, with JavaScript turned off and on a small phone",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content.spec.ts",
        title:
          "a docs page links its Markdown file and its Open menu opens ChatGPT or Claude with JavaScript turned off, in controls that fit a small phone",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-page-lists",
    outcome: "The docs home links every docs page of its language, and the index of every section links every page of that section",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "content-seo.spec.ts", title: "the docs home links every docs page of its locale" },
      { spec: "content-seo.spec.ts", title: "the index of every docs section links every page of its section" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-page-source",
    outcome: "Every docs page shows the day it last changed, the date its structured data gives, and links its file in GitHub's editor",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content-seo.spec.ts",
        title:
          "a docs page shows the day it last changed, the date its structured data gives, and links its file on GitHub, in every locale",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-search",
    outcome: "The docs search downloads the static index of the page's language and finds pages in it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content.spec.ts",
        title: "content without the Worker › the en-US docs search downloads its own static index and finds pages in it",
      },
      {
        spec: "content.spec.ts",
        title: "content without the Worker › the pl-PL docs search downloads its own static index and finds pages in it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "changelog-links",
    outcome:
      "The changelog lists every change, one section per day under its date, newest first, a fixed number of days to a page, with a list of every day by month beside it, or in the dropdown at its top on a phone, that opens the page holding each day at that day, and a pager to the newer and older pages; a link to a day, or to the page each day had, opens the page that holds that day at that day; a page or day it does not have is not found; each entry ends with a link to the pull request or commit it came from, and each released entry with a link to the release that first shipped it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content.spec.ts",
        title:
          "the changelog lists its newest days under their dates, newest first, a fixed number to a page, every bullet ending with a link to its pull request or commit named for screen readers, and lists every day by month beside them",
      },
      {
        spec: "content.spec.ts",
        title:
          "every page of the changelog lists its own days, links every bullet to its pull request or commit and to the first release that shipped it, and leads to the pages around it",
      },
      {
        spec: "content.spec.ts",
        title:
          "the changelog pager marks the page it is on and leads to the newer and older pages, on the first, a middle and the last page",
      },
      {
        spec: "content.spec.ts",
        title: "a link to a day of the changelog, or to the page each day had, opens the changelog page that holds that day at that day",
      },
      {
        spec: "content.spec.ts",
        title: "the oldest day in the first page's list of all days opens the changelog page that holds it, at that day",
      },
      { spec: "content.spec.ts", title: "on a phone, every page of the changelog lists every day in the dropdown at its top" },
      { spec: "content.spec.ts", title: "the changelog answers a page or a day it does not have as not found" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-article",
    outcome: "A visitor opens a published article from the blog without a browser error",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "content.spec.ts", title: "blog opens a published article without browser errors" }],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-faq",
    outcome: "The FAQ at the end of a blog post opens an answer with JavaScript turned off, one answer at a time, with no height animation",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content.spec.ts",
        title: "a blog post's FAQ opens an answer with JavaScript turned off, one answer at a time, with no height animation",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-highlights",
    outcome: "The blog leads with the posts BLOG.FEATURED_POSTS names, then the latest and the recently updated posts",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "blog-index.spec.ts", title: "leads the blog with the featured posts, then the latest and the recently updated posts" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-search",
    outcome:
      "A visitor searches, filters by topic and sorts every post of the blog, and the address keeps the view without a hydration error",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "blog-index.spec.ts", title: "searches every post as the reader types and keeps the search in the address" },
      { spec: "blog-index.spec.ts", title: "a search typed before the blog has loaded filters the posts once it has" },
      { spec: "blog-index.spec.ts", title: "filters the posts by topic" },
      { spec: "blog-index.spec.ts", title: "sorts the posts by their latest update and shows that date" },
      { spec: "blog-index.spec.ts", title: "hydrates a filtered address onto the prerendered blog without a browser error" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-finder",
    outcome:
      "On a wide screen the blog and its archive pages keep a finder beside the posts, with the search, the sort and the topics in place above an index of every post that scrolls on its own, every topic a popover away, and a change in it brings the reader to the matching posts",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "blog-index.spec.ts", title: "keeps the finder beside the posts from the featured posts through the archive" },
      {
        spec: "blog-index.spec.ts",
        title:
          "keeps the search, the sort and the topics in place while the page and the finder's index scroll, and scrolls only the index",
      },
      {
        spec: "blog-index.spec.ts",
        title: "keeps a few posts of the finder's index in view on a window 700px high, and the controls in place from 800px",
      },
      {
        spec: "blog-index.spec.ts",
        title: "keeps a few posts of the finder's index in view on a window 800px high, and the controls in place from 800px",
      },
      {
        spec: "blog-index.spec.ts",
        title: "keeps a few posts of the finder's index in view on a window 900px high, and the controls in place from 800px",
      },
      {
        spec: "blog-index.spec.ts",
        title: "keeps a few posts of the finder's index in view on a window 1100px high, and the controls in place from 800px",
      },
      {
        spec: "blog-index.spec.ts",
        title: "opens every topic from the finder in a popover and keeps the finder's controls the same height",
      },
      {
        spec: "blog-index.spec.ts",
        title: "brings the reader from the featured posts to the posts a finder filter matches, and clears every filter in one press",
      },
      { spec: "blog-index.spec.ts", title: "searches every post from an archive page and opens the blog at the matching posts" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-finder-phone",
    outcome:
      "On a phone the blog keeps its search under the header and filters the posts from a sheet, showing the active filters and clearing them in one press",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "blog-index.spec.ts",
        title: "keeps the search under the header on a phone and filters the posts from a sheet that shows and clears the active filters",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-more-posts",
    outcome:
      "A visitor loads more posts in place with JavaScript, or follows the archive's pages without it, and each archive page names its own canonical address and neighbours",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "blog-index.spec.ts", title: "loads the next posts in place without moving the page" },
      { spec: "blog-index.spec.ts", title: "follows the archive's pages without JavaScript" },
      { spec: "blog-index.spec.ts", title: "/blog/page/2 names its own canonical address and links the blog as its previous page" },
      { spec: "blog-index.spec.ts", title: "/ja-JP/blog/page/2 names its own canonical address and links the blog as its previous page" },
      { spec: "blog-index.spec.ts", title: "answers an archive page that does not exist with 404" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-post-rail",
    outcome: "On a wide screen a post lists every other post beside it and marks the one being read",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "blog-index.spec.ts", title: "lists every post beside a post and marks the one being read" }],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "article-reading-position",
    outcome:
      "On a wide screen the table of contents beside a blog post or a docs page marks the section being read and moves its line with the scroll, in its own list and without gliding for a reader who prefers reduced motion",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "table-of-contents.spec.ts",
        title:
          "the table of contents beside an article › marks the section the reader scrolls to in a blog post and glides its line to the next entry as the next heading rises",
      },
      {
        spec: "table-of-contents.spec.ts",
        title:
          "the table of contents beside an article › marks the section the reader scrolls to in a docs page and glides its line to the next entry as the next heading rises",
      },
      {
        spec: "table-of-contents.spec.ts",
        title: "the table of contents beside an article › keeps the current entry in view of its own list without moving the page",
      },
      {
        spec: "table-of-contents.spec.ts",
        title:
          "the table of contents beside an article › keeps the line on the current entry without gliding when the reader prefers reduced motion",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "landing-notes",
    outcome: "The landing page leads its notes with the featured post and links the latest posts in its prerendered HTML",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "blog-index.spec.ts",
        title: "leads the landing page's notes with the featured post and links the latest posts, before JavaScript runs",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-share",
    outcome:
      "A post shares its canonical address on every network and by copying it, with and without JavaScript and before its article has loaded, keeps its share links where the server rendered them once it hydrates, and links each section to itself",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "blog-share.spec.ts",
        title: "shares the post's canonical URL on every network from under the title and from the end of the article",
      },
      { spec: "blog-share.spec.ts", title: "copies the canonical URL and confirms it on screen" },
      {
        spec: "blog-share.spec.ts",
        title: "copies the canonical URL when pressed before the browser has loaded the article, and keeps the article the server rendered",
      },
      {
        spec: "blog-share.spec.ts",
        title:
          "keeps the end of the article where the server rendered it once the post hydrates, so a press there lands on what the reader aimed at",
      },
      { spec: "blog-share.spec.ts", title: "shares by link without JavaScript" },
      { spec: "blog-share.spec.ts", title: "links every section of the post to itself, from its words and from its copy link" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-author",
    outcome:
      "A post ends with a box that introduces its author and links the author's page in the post's language, which lists every post by the author, and both describe the author to search engines as one Person",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "blog-author.spec.ts", title: "follows the byline at the end of a post to the author page, which lists the post" },
      { spec: "blog-author.spec.ts", title: "keeps the language from a Polish post to the Polish author page" },
      { spec: "blog-author.spec.ts", title: "prerenders the author page in every language with its canonical address and alternates" },
      {
        spec: "blog-author.spec.ts",
        title: "describes the author of a post as a Person that the author page describes as its ProfilePage",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "blog-feeds",
    outcome: "Each language's blog names its own feed, and the feed lists exactly the published posts of that language with their dates",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "content-seo.spec.ts", title: "/blog names the blog feed of its own language" },
      { spec: "content-seo.spec.ts", title: "/ja-JP/blog names the blog feed of its own language" },
      {
        spec: "content-seo.spec.ts",
        title: "every blog feed lists exactly the published posts of its language with their publication dates",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "content-without-worker",
    outcome: "Client navigation through the docs and the blog requests nothing but static files",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content.spec.ts",
        title: "content without the Worker › client navigations through the docs and the blog request nothing but static files",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "docs-theme",
    outcome: "The theme chosen in the docs applies at once and survives a reload",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "theme.spec.ts", title: "documentation theme selector changes and persists the selected theme" }],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "docs-keep-locale",
    outcome: "The docs and the blog keep the visitor's language through client navigation",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "content.spec.ts", title: "Polish documentation retains its locale during navigation" },
      { spec: "locales.spec.ts", title: "pl-PL: localized docs and blog retain their language after navigation" },
    ],
  },
] as const satisfies readonly E2e["flow"][]
