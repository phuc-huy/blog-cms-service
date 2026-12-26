import type { APIRoute } from "astro"
import { getDomainContext } from "@/lib/domain-context"
import { BLOCKED_SCRAPER_BOTS } from "@/lib/bot-guard"

export const GET: APIRoute = async ({ request, url }) => {
    const ctx = await getDomainContext(request, url, undefined, "/")
    if (!ctx.project || !ctx.allowIndex) {
        // Direct CMS host: disallow indexing so only real project domains are indexed
        return new Response("User-agent: *\nDisallow: /\n", {
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "public, s-maxage=300"
            }
        })
    }

    const cleanBase = ctx.basePath === "/" ? "" : ctx.basePath.replace(/\/+$/, "")
    const badBotRules = BLOCKED_SCRAPER_BOTS.map((b) => `User-agent: ${b}\nDisallow: /`)

    const body = [
        "# Beneficial Search & AI Answer Engines",
        "User-agent: Googlebot",
        "Allow: /",
        "",
        "User-agent: Bingbot",
        "Allow: /",
        "",
        "User-agent: OAI-SearchBot",
        "Allow: /",
        "",
        "User-agent: ChatGPT-User",
        "Allow: /",
        "",
        "User-agent: PerplexityBot",
        "Allow: /",
        "",
        "User-agent: Claude-SearchBot",
        "Allow: /",
        "",
        "# Block aggressive scraper bots",
        ...badBotRules,
        "",
        "User-agent: *",
        "Allow: /",
        "Disallow: /nimda/",
        "Disallow: /api/nimda/",
        "",
        `Sitemap: ${ctx.externalOrigin}${cleanBase}/sitemap.xml`,
        `# LLMs GEO Index: ${ctx.externalOrigin}${cleanBase}/llms.txt`
    ].join("\n")

    return new Response(body, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, s-maxage=300"
        }
    })
}
