import fs from "node:fs"
import path from "node:path"
import mime from "mime-types"
import type { APIRoute } from "astro"
import { getDomainIconsDir } from "@/services/icons"

export const GET: APIRoute = async ({ params }) => {
    const key = params.key || ""
    const filename = path.basename(params.name || "")
    if (!key || !filename) return new Response("Not found", { status: 404 })

    const filePath = path.join(getDomainIconsDir(key), filename)
    if (!fs.existsSync(filePath)) {
        return new Response("File not found", { status: 404 })
    }

    const stat = fs.statSync(filePath)
    if (!stat.isFile()) {
        return new Response("Invalid file", { status: 400 })
    }

    const buffer = fs.readFileSync(filePath)
    const contentType = filename.endsWith(".ico")
        ? "image/x-icon"
        : mime.lookup(filename) || "application/octet-stream"

    return new Response(buffer, {
        headers: {
            "Content-Type": contentType,
            "Content-Length": stat.size.toString(),
            "Cache-Control": "public, max-age=31536000, immutable"
        }
    })
}
