#!/usr/bin/env node
/**
 * Stdio-to-HTTP MCP Bridge for Blog CMS Hub.
 * Connects desktop AI agents (Antigravity, Cursor, Claude Desktop) to /api/mcp.
 */
import readline from "node:readline"

const MCP_URL = process.env.BLOG_CMS_MCP_URL || "http://localhost:3000/api/mcp"
const MCP_API_KEY = process.env.MCP_API_KEY || ""

const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity
})

rl.on("line", async (line) => {
    const trimmed = line.trim()
    if (!trimmed) return

    let parsed
    try {
        parsed = JSON.parse(trimmed)
    } catch {
        process.stdout.write(
            JSON.stringify({
                jsonrpc: "2.0",
                id: null,
                error: { code: -32700, message: "Invalid JSON" }
            }) + "\n"
        )
        return
    }

    try {
        const headers = { "Content-Type": "application/json" }
        if (MCP_API_KEY) {
            headers["Authorization"] = `Bearer ${MCP_API_KEY}`
        }

        const res = await fetch(MCP_URL, {
            method: "POST",
            headers,
            body: JSON.stringify(parsed)
        })

        if (res.status === 202 || res.status === 204) {
            return
        }

        const text = await res.text()
        if (text) {
            process.stdout.write(text + "\n")
        }
    } catch (err) {
        if (parsed.id !== undefined) {
            process.stdout.write(
                JSON.stringify({
                    jsonrpc: "2.0",
                    id: parsed.id,
                    error: {
                        code: -32603,
                        message: `Failed to reach ${MCP_URL}: ${err instanceof Error ? err.message : String(err)}`
                    }
                }) + "\n"
            )
        }
    }
})
