import { Hono } from "hono"
import { handleMcpRequest, MCP_TOOLS, type JsonRpcRequest } from "../mcp"

export const mcpRoutes = new Hono()

mcpRoutes.get("/", (c) => {
    return c.json({
        name: "blog-cms-hub-mcp",
        version: "2.0.0",
        protocol: "MCP JSON-RPC 2.0 over HTTP",
        authRequired: Boolean(process.env.MCP_API_KEY),
        tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description }))
    })
})

mcpRoutes.post("/", async (c) => {
    const expectedKey = process.env.MCP_API_KEY
    if (expectedKey) {
        const auth = c.req.header("authorization") || ""
        const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : ""
        const headerKey = c.req.header("x-mcp-key") || ""
        if (bearer !== expectedKey && headerKey !== expectedKey) {
            return c.json(
                {
                    jsonrpc: "2.0",
                    id: null,
                    error: { code: -32001, message: "Unauthorized: Invalid MCP_API_KEY" }
                },
                401
            )
        }
    }

    try {
        const body = await c.req.json()
        if (Array.isArray(body)) {
            const responses = await Promise.all(
                body.map((item: JsonRpcRequest) => handleMcpRequest(item))
            )
            const filtered = responses.filter(Boolean)
            if (filtered.length === 0) return c.body(null, 202)
            return c.json(filtered)
        }
        const res = await handleMcpRequest(body as JsonRpcRequest)
        if (!res) return c.body(null, 202)
        return c.json(res)
    } catch (err) {
        return c.json(
            {
                jsonrpc: "2.0",
                id: null,
                error: {
                    code: -32700,
                    message: err instanceof Error ? err.message : "Parse error"
                }
            },
            400
        )
    }
})
