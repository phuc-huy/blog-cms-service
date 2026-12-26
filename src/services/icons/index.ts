import fs from "node:fs"
import path from "node:path"
import sharp from "sharp"
import { getUploadDir } from "@/db/mutations"

export interface DomainIconSet {
    ico: string
    png16: string
    png32: string
    appleTouch: string
    icon192: string
    icon512: string
    generatedAt: string
}

const ICON_OUTPUTS = [
    { key: "png16", file: "favicon-16x16.png", size: 16 },
    { key: "png32", file: "favicon-32x32.png", size: 32 },
    { key: "appleTouch", file: "apple-touch-icon.png", size: 180 },
    { key: "icon192", file: "android-chrome-192x192.png", size: 192 },
    { key: "icon512", file: "android-chrome-512x512.png", size: 512 }
] as const

export function sanitizeProjectKey(key: string): string {
    const cleaned = key
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
    return cleaned || "default"
}

export function getDomainIconsDir(projectKey: string): string {
    return path.join(getUploadDir(), "icons", sanitizeProjectKey(projectKey))
}

function buildIco(pngFrames: { size: number; buf: Buffer }[]): Buffer {
    const header = Buffer.alloc(6)
    header.writeUInt16LE(0, 0)
    header.writeUInt16LE(1, 2)
    header.writeUInt16LE(pngFrames.length, 4)

    const entries: Buffer[] = []
    let offset = 6 + pngFrames.length * 16

    for (const { size, buf } of pngFrames) {
        const entry = Buffer.alloc(16)
        entry.writeUInt8(size >= 256 ? 0 : size, 0)
        entry.writeUInt8(size >= 256 ? 0 : size, 1)
        entry.writeUInt8(0, 2)
        entry.writeUInt8(0, 3)
        entry.writeUInt16LE(1, 4)
        entry.writeUInt16LE(32, 6)
        entry.writeUInt32LE(buf.length, 8)
        entry.writeUInt32LE(offset, 12)
        entries.push(entry)
        offset += buf.length
    }

    return Buffer.concat([header, ...entries, ...pngFrames.map((f) => f.buf)])
}

async function loadSourceBuffer(sourceUrl: string): Promise<Buffer> {
    const trimmed = sourceUrl.trim()
    if (!trimmed) {
        throw new Error("Thiếu đường dẫn ảnh icon gốc")
    }

    // Local uploaded asset path: /uploads/<file>
    const uploadMatch = trimmed.match(/\/uploads\/([^/?#]+)$/)
    if (uploadMatch) {
        const filename = path.basename(decodeURIComponent(uploadMatch[1]))
        const filePath = path.join(getUploadDir(), filename)
        if (!fs.existsSync(filePath)) {
            throw new Error(`Không tìm thấy file ảnh nguồn: ${filename}`)
        }
        return fs.readFileSync(filePath)
    }

    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        const res = await fetch(trimmed)
        if (!res.ok) {
            throw new Error(`Không tải được ảnh nguồn (HTTP ${res.status})`)
        }
        return Buffer.from(await res.arrayBuffer())
    }

    throw new Error("Nguồn icon phải là ảnh trong /uploads/ hoặc URL http(s) hợp lệ")
}

export async function generateDomainIcons(
    projectKey: string,
    sourceUrlOrBuffer: string | Buffer
): Promise<DomainIconSet> {
    const safeKey = sanitizeProjectKey(projectKey)
    const targetDir = getDomainIconsDir(safeKey)
    fs.mkdirSync(targetDir, { recursive: true })

    const inputBuf = Buffer.isBuffer(sourceUrlOrBuffer)
        ? sourceUrlOrBuffer
        : await loadSourceBuffer(sourceUrlOrBuffer)

    const version = Date.now()
    const baseUrl = `/uploads/icons/${safeKey}`

    const iconSet: DomainIconSet = {
        ico: `${baseUrl}/favicon.ico?v=${version}`,
        png16: `${baseUrl}/favicon-16x16.png?v=${version}`,
        png32: `${baseUrl}/favicon-32x32.png?v=${version}`,
        appleTouch: `${baseUrl}/apple-touch-icon.png?v=${version}`,
        icon192: `${baseUrl}/android-chrome-192x192.png?v=${version}`,
        icon512: `${baseUrl}/android-chrome-512x512.png?v=${version}`,
        generatedAt: new Date(version).toISOString()
    }

    const baseImage = sharp(inputBuf).rotate()

    await Promise.all(
        ICON_OUTPUTS.map((out) =>
            baseImage
                .clone()
                .resize(out.size, out.size, {
                    fit: "contain",
                    background: { r: 0, g: 0, b: 0, alpha: 0 }
                })
                .png({ compressionLevel: 9 })
                .toFile(path.join(targetDir, out.file))
        )
    )

    const icoSizes = [16, 32, 48]
    const icoFrames = await Promise.all(
        icoSizes.map(async (size) => ({
            size,
            buf: await baseImage
                .clone()
                .resize(size, size, {
                    fit: "contain",
                    background: { r: 0, g: 0, b: 0, alpha: 0 }
                })
                .png({ compressionLevel: 9 })
                .toBuffer()
        }))
    )

    fs.writeFileSync(path.join(targetDir, "favicon.ico"), buildIco(icoFrames))
    return iconSet
}
