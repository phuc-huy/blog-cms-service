import type { APIRoute } from "astro"
import { getDomainContext, renderProjectLlmsTxt } from "@/lib/domain-context"

export const GET: APIRoute = async ({ params, request, url }) => {
    const key = params.key || ""
    const ctx = await getDomainContext(request, url, key, `/site/${key}`)
    if (!ctx.project) return new Response("Project not found", { status: 404 })
    const txt = await renderProjectLlmsTxt(ctx.project, ctx.basePath, ctx.externalOrigin)
    return new Response(txt, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
        }
    })
}
