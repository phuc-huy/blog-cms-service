import type { APIRoute } from "astro"
import { resolveProjectFromRequest } from "@/db/queries"
import { SITE_CONFIG } from "@/lib/config"
import { getAbsoluteUrl } from "@/lib/seo-geo"

export const GET: APIRoute = async ({ request, url }) => {
    const project = await resolveProjectFromRequest(request, url)
    const tc = project?.themeConfig || {}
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
              { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
              { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
          ]

    const manifest = {
        name: project ? tc.siteTitle || project.name : SITE_CONFIG.name,
        short_name: project ? project.name : SITE_CONFIG.name,
        description: project ? tc.heroSubtitle || project.description : SITE_CONFIG.description,
        icons: manifestIcons,
        theme_color: project?.color || "#0f172a",
        background_color: project ? "#ffffff" : "#0f172a",
        display: "standalone",
        scope: "/",
        start_url: "/"
    }

    return new Response(JSON.stringify(manifest, null, 2), {
        headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
        }
    })
}
