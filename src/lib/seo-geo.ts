import { SITE_CONFIG } from "./config"
import { generateSlug } from "./slug"

export interface TocHeading {
    id: string
    text: string
    level: number
}

export function stripHtml(html: string): string {
    if (!html) return ""
    return html
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, " ")
        .trim()
}

export function calculateReadingTime(html: string): number {
    const text = stripHtml(html)
    if (!text) return 1
    const words = text.split(/\s+/).filter(Boolean).length
    return Math.max(1, Math.ceil(words / 200))
}

export function extractHeadingsAndInjectIds(html: string): {
    htmlWithIds: string
    headings: TocHeading[]
} {
    if (!html) return { htmlWithIds: "", headings: [] }

    const headings: TocHeading[] = []
    const usedIds = new Set<string>()

    const htmlWithIds = html.replace(
        /<h([1-3])([^>]*)>([\s\S]*?)<\/h\1>/gi,
        (match, levelStr: string, attrs: string, inner: string) => {
            const level = parseInt(levelStr, 10)
            const plainText = stripHtml(inner)
            if (!plainText) return match

            const existingIdMatch = attrs.match(/\sid=["']([^"']+)["']/i)
            let id = existingIdMatch
                ? existingIdMatch[1]
                : generateSlug(plainText) || `section-${headings.length + 1}`

            if (usedIds.has(id)) {
                let idx = 2
                while (usedIds.has(`${id}-${idx}`)) idx++
                id = `${id}-${idx}`
            }
            usedIds.add(id)
            headings.push({ id, text: plainText, level })

            if (existingIdMatch) return match
            return `<h${level}${attrs} id="${id}">${inner}</h${level}>`
        }
    )

    return { htmlWithIds, headings }
}

export function htmlToMarkdown(html: string): string {
    if (!html) return ""
    return html
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n")
        .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n")
        .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n")
        .replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, "\n#### $1\n")
        .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, "\n```\n$1\n```\n")
        .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
        .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, "\n> $1\n")
        .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n")
        .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
        .replace(/<img[^>]*src=["']([^"']+)["'][^>]*alt=["']([^"']*)["'][^>]*\/?>/gi, "![$2]($1)")
        .replace(/<img[^>]*src=["']([^"']+)["'][^>]*\/?>/gi, "![]($1)")
        .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
        .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n\n")
        .replace(/<\/(ul|ol|div|section|article)>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
}

export function getAbsoluteUrl(pathOrUrl: string): string {
    if (!pathOrUrl) return `${SITE_CONFIG.url}/favicon.ico`
    if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
        return pathOrUrl
    }
    return `${SITE_CONFIG.url}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`
}

export function buildWebsiteJsonLd() {
    return {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: SITE_CONFIG.name,
        description: SITE_CONFIG.description,
        url: SITE_CONFIG.url,
        potentialAction: {
            "@type": "SearchAction",
            target: {
                "@type": "EntryPoint",
                urlTemplate: `${SITE_CONFIG.url}/?q={search_term_string}`
            },
            "query-input": "required name=search_term_string"
        }
    }
}

export function buildBreadcrumbJsonLd(items: { name: string; url: string }[]) {
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: item.name,
            item: item.url
        }))
    }
}

export function buildCollectionJsonLd(params: {
    name: string
    description: string
    url: string
}) {
    return {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: params.name,
        description: params.description,
        url: params.url,
        isPartOf: {
            "@type": "WebSite",
            name: SITE_CONFIG.name,
            url: SITE_CONFIG.url
        }
    }
}

export function buildArticleJsonLd(post: {
    title: string
    description: string
    slug: string
    type?: string
    thumbnailUrl?: string
    authorName?: string
    publishedAt?: string | null
    updatedAt?: string
    createdAt?: string
    tags?: string[]
    tldr?: string
    readingTime?: number
    contentHtml?: string
    category?: { name: string } | null
}) {
    const schemaType =
        post.type === "news"
            ? "NewsArticle"
            : post.type === "guide" || post.type === "docs"
              ? "TechArticle"
              : "BlogPosting"

    const url = `${SITE_CONFIG.url}/posts/${post.slug}`
    const published = post.publishedAt || post.createdAt || new Date().toISOString()
    const modified = post.updatedAt || published
    const wordCount = post.contentHtml
        ? stripHtml(post.contentHtml).split(/\s+/).filter(Boolean).length
        : undefined

    return {
        "@context": "https://schema.org",
        "@type": schemaType,
        inLanguage: "vi",
        headline: post.title,
        description: post.description,
        abstract: post.tldr || post.description,
        image: post.thumbnailUrl ? [getAbsoluteUrl(post.thumbnailUrl)] : undefined,
        datePublished: new Date(published).toISOString(),
        dateModified: new Date(modified).toISOString(),
        author: {
            "@type": "Person",
            name: post.authorName || SITE_CONFIG.name
        },
        publisher: {
            "@type": "Organization",
            name: SITE_CONFIG.name,
            url: SITE_CONFIG.url
        },
        mainEntityOfPage: {
            "@type": "WebPage",
            "@id": url
        },
        ...(post.category?.name ? { articleSection: post.category.name } : {}),
        ...(post.tags && post.tags.length > 0 ? { keywords: post.tags.join(", ") } : {}),
        ...(post.readingTime ? { timeRequired: `PT${post.readingTime}M` } : {}),
        ...(wordCount ? { wordCount } : {})
    }
}

export function buildFaqJsonLd(faqs: { question: string; answer: string }[]) {
    if (!faqs || faqs.length === 0) return null
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: {
                "@type": "Answer",
                text: faq.answer
            }
        }))
    }
}
