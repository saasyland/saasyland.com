import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { authorNode, pageAuthor, postListNode } from "~/src/lib/blog/blog-seo"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const AUTHOR = BLOG.AUTHORS[BLOG.AUTHOR.PIOTR_BOROWIECKI]

describe("the structured data of the blog", () => {
  it("names a post's author and the author page for the page head", () => {
    expect(pageAuthor(BLOG.AUTHOR.PIOTR_BOROWIECKI)).toStrictEqual({
      name: AUTHOR.name,
      pathname: `${ROUTES.AUTHORS.BASE}/piotr-borowiecki`,
    })
  })

  it("describes an author as a person with the author page of the language, the image, the role and the profiles", () => {
    const author = { ...AUTHOR, bio: "", id: BLOG.AUTHOR.PIOTR_BOROWIECKI, role: "創業者" }

    expect(authorNode({ author, locale: I18N.SUPPORTED_LOCALE.JA_JP })).toStrictEqual({
      "@id": `${APP_URL}/ja-JP/authors/piotr-borowiecki#person`,
      "@type": "Person",
      image: `${APP_URL}${AUTHOR.image}`,
      jobTitle: "創業者",
      name: AUTHOR.name,
      sameAs: ["https://github.com/pjborowiecki", "https://www.linkedin.com/in/pjborowiecki/"],
      url: `${APP_URL}/ja-JP/authors/piotr-borowiecki`,
    })
  })

  it("numbers the posts of a list from the first post of its page", () => {
    const id = `${APP_URL}/de-DE/blog/page/2#posts`

    expect(postListNode({ id, offset: 12, posts: [{ title: "Older", url: "/de-DE/blog/older" }], total: 13 })).toStrictEqual({
      "@id": id,
      "@type": "ItemList",
      itemListElement: [{ "@type": "ListItem", name: "Older", position: 13, url: `${APP_URL}/de-DE/blog/older` }],
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      numberOfItems: 13,
    })
  })
})
