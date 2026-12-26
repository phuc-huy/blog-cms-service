import type { APIRoute } from "astro"
import { getDomainContext, renderProjectLlmsTxt } from "@/lib/domain-context"

export const GET: APIRoute = async ({ request, url }) => {
    const ctx = await getDomainContext(request, url, undefined, "/")
    if (!ctx.project) {
        return new Response("Not found", { status: 404 })
    }
    const txt = await renderProjectLlmsTxt(ctx.project, ctx.basePath, ctx.externalOrigin)
    return new Response(txt, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
        }
    })
}
