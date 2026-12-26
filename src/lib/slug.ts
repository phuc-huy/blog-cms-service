import crypto from "node:crypto"

export function generateSlug(input: string): string {
    if (!input) return ""
    return input
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
}

export function genShortId(length = 8): string {
    return crypto.randomBytes(length).toString("hex").slice(0, length)
}

export function newUuid(): string {
    return crypto.randomUUID()
}
