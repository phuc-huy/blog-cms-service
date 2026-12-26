import type { ProjectDTO } from "@/db/queries"
import { listProjectsWithStats, queryPosts, resolveProjectFromRequest } from "@/db/queries"
import { SITE_CONFIG } from "./config"

export interface DomainContext {
    project: ProjectDTO | null
    basePath: string
    externalOrigin: string
    allowIndex: boolean
}

export async function getDomainContext(
    request: Request,
    url: URL,
    explicitKey?: string,
    defaultBasePath?: string
): Promise<DomainContext> {
    const project = await resolveProjectFromRequest(request, url, explicitKey)
    const proto = request.headers.get("x-forwarded-proto") || "https"
    const isEmbed = url.searchParams.get("embed") === "1"
    const hostHeader =
        request.headers.get("x-forwarded-host") || request.headers.get("host") || ""
    const rawHost = hostHeader.split(",")[0].trim()
    const cleanHost = rawHost.toLowerCase().replace(/:\d+$/, "")

    let projectOrigin = ""
    if (project?.mountHost) {
        projectOrigin = `https://${project.mountHost}`
    } else if (project?.link) {
        try {
            projectOrigin = new URL(project.link).origin
        } catch {
            // ignore
        }
    }

    const externalOrigin =
        isEmbed && projectOrigin
            ? projectOrigin
            : rawHost
              ? `${proto}://${rawHost}`
              : projectOrigin || SITE_CONFIG.url

    let cmsHost = ""
    try {
        cmsHost = new URL(SITE_CONFIG.url).hostname.toLowerCase()
    } catch {
        // ignore
    }

    const headerBase = request.headers.get("x-blog-base")?.trim()
    const basePath =
        headerBase ||
        (project?.basePath ? project.basePath : undefined) ||
        defaultBasePath ||
        "/blog"

    // Only allow search engines to index when accessed via the project's mounted host or ?embed=1 proxy
    const isDirectCmsHost = !cleanHost || (cmsHost && cleanHost === cmsHost)
    const allowIndex = Boolean(
        project && (isEmbed || !isDirectCmsHost || project.mountHost === cleanHost)
    )

    return { project, basePath, externalOrigin, allowIndex }
}

export async function renderProjectSitemapXml(
    project: ProjectDTO,
    basePath: string,
    externalOrigin: string
): Promise<string> {
    const cleanBase = basePath === "/" ? "" : basePath.replace(/\/+$/, "")
    const homeUrl = `${externalOrigin}${cleanBase || "/"}`
    const { data: posts } = await queryPosts({
        projectId: project.id,
        status: "published",
        limit: 1000,
        page: 1
    })

    const urls = [
        `<url><loc>${homeUrl}</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`
    ]
    for (const p of posts) {
        const loc = `${externalOrigin}${cleanBase}/${p.slug}`
        const lastmod = new Date(p.updatedAt || p.publishedAt || p.createdAt).toISOString()
        urls.push(
            `<url><loc>${loc}</loc><lastmod>${lastmod}</lastmod><changefreq>weekly</changefreq><priority>${p.isFeatured ? "0.9" : "0.8"}</priority></url>`
        )
    }

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`
}

export async function renderProjectLlmsTxt(
    project: ProjectDTO,
    basePath: string,
    externalOrigin: string
): Promise<string> {
    const cleanBase = basePath === "/" ? "" : basePath.replace(/\/+$/, "")
    const homeUrl = `${externalOrigin}${cleanBase || "/"}`
    const { data: posts } = await queryPosts({
        projectId: project.id,
        status: "published",
        limit: 100,
        page: 1
    })

    const lines = [
        `# ${project.themeConfig?.siteTitle || project.name}`,
        "",
        `> ${project.themeConfig?.heroSubtitle || project.description || ""}`,
        "",
        `- Blog URL: ${homeUrl}`,
        `- Sitemap: ${externalOrigin}${cleanBase}/sitemap.xml`,
        ""
    ]

    if (posts.length > 0) {
        lines.push("## Articles", "")
        for (const p of posts) {
            const loc = `${externalOrigin}${cleanBase}/${p.slug}`
            lines.push(`- [${p.title}](${loc}): ${p.tldr || p.description}`)
        }
    }

    return lines.join("\n")
}
