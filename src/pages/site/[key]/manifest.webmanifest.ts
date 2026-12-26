import type { APIRoute } from "astro"
import { getProjectByKey } from "@/db/queries"
import { getAbsoluteUrl } from "@/lib/seo-geo"

export const GET: APIRoute = async ({ params }) => {
    const project = await getProjectByKey(params.key || "")
    if (!project) {
        return new Response("Not found", { status: 404 })
    }

    const tc = project.themeConfig || {}
    const icons = tc.icons
    const manifestIcons = icons
        ? [
              { src: getAbsoluteUrl(icons.png16), sizes: "16x16", type: "image/png" },
              { src: getAbsoluteUrl(icons.png32), sizes: "32x32", type: "image/png" },
              {
                  src: getAbsoluteUrl(icons.appleTouch),
                  sizes: "180x180",
                  type: "image/png",
                  purpose: "any"
              },
              {
                  src: getAbsoluteUrl(icons.icon192),
                  sizes: "192x192",
                  type: "image/png",
                  purpose: "any maskable"
              },
              {
                  src: getAbsoluteUrl(icons.icon512),
                  sizes: "512x512",
                  type: "image/png",
                  purpose: "any maskable"
              }
          ]
        : [
              { src: getAbsoluteUrl("/android-chrome-192x192.png"), sizes: "192x192", type: "image/png" },
              { src: getAbsoluteUrl("/android-chrome-512x512.png"), sizes: "512x512", type: "image/png" }
          ]

    const manifest = {
        name: tc.siteTitle || project.name,
        short_name: project.name,
        description: tc.heroSubtitle || project.description || "",
        icons: manifestIcons,
        theme_color: project.color || "#0f172a",
        background_color: "#ffffff",
        display: "standalone",
        start_url: project.basePath || "/"
    }

    return new Response(JSON.stringify(manifest, null, 2), {
        headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
        }
    })
}
