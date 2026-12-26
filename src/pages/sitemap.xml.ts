import type { APIRoute } from "astro"
import { getDomainContext, renderProjectSitemapXml } from "@/lib/domain-context"

export const GET: APIRoute = async ({ request, url }) => {
    const ctx = await getDomainContext(request, url, undefined, "/")
    if (!ctx.project) {
        return new Response("Not found", { status: 404 })
    }
    const xml = await renderProjectSitemapXml(ctx.project, ctx.basePath, ctx.externalOrigin)
    return new Response(xml, {
        headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
        }
    })
}
