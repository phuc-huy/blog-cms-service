const rawSiteUrl = (
    process.env.PUBLIC_SITE_URL ||
    import.meta.env?.PUBLIC_SITE_URL ||
    "http://localhost:3000"
).replace(/\/+$/, "")

export const SITE_CONFIG = {
    name: "PhucHuy Hub",
    url: rawSiteUrl,
    description:
        "Trung tâm nội dung tập trung Blog, Hướng dẫn (Guide), Tin tức (News) và Tài liệu kỹ thuật đa dự án.",
    keywords: [
        "blog",
        "guide",
        "news",
        "hướng dẫn",
        "tin tức công nghệ",
        "tài liệu dự án",
        "knowledge hub"
    ]
}

export const POST_TYPES = [
    { value: "all", label: "Tất cả" },
    { value: "blog", label: "Blog" },
    { value: "guide", label: "Guide" },
    { value: "news", label: "News" },
    { value: "docs", label: "Docs" },
    { value: "changelog", label: "Changelog" }
] as const

export const POST_TYPE_META: Record<string, { label: string; badgeClass: string }> = {
    blog: { label: "Blog", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
    guide: { label: "Guide", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    news: { label: "News", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" },
    docs: { label: "Docs", badgeClass: "bg-purple-50 text-purple-700 border-purple-200" },
    changelog: { label: "Changelog", badgeClass: "bg-rose-50 text-rose-700 border-rose-200" }
}

export function formatViews(views: number): string {
    if (!views) return "0"
    if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
    if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, "")}K`
    return String(views)
}
