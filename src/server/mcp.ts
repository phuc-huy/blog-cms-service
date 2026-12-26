import {
    getHubStats,
    getPostBySlugOrId,
    listAssetsQuery,
    listCategories,
    listProjectsWithStats,
    queryPosts
} from "@/db/queries"
import {
    createCategory,
    createPost,
    createProject,
    deletePost,
    updatePost
} from "@/db/mutations"

export interface JsonRpcRequest {
    jsonrpc?: string
    id?: string | number | null
    method: string
    params?: Record<string, any>
}

export interface JsonRpcResponse {
    jsonrpc: "2.0"
    id: string | number | null
    result?: unknown
    error?: {
        code: number
        message: string
        data?: unknown
    }
}

export const MCP_TOOLS = [
    {
        name: "get_hub_stats",
        description:
            "Get overall Content Hub statistics: total views, published/draft post counts, breakdown by project and post type, and top viewed posts.",
        inputSchema: { type: "object", properties: {}, additionalProperties: false }
    },
    {
        name: "list_projects",
        description: "List all projects in the Content Hub with post counts and total views.",
        inputSchema: {
            type: "object",
            properties: {
                search: { type: "string", description: "Optional search by project name or key" }
            },
            additionalProperties: false
        }
    },
    {
        name: "create_project",
        description: "Create a new project in the Content Hub.",
        inputSchema: {
            type: "object",
            properties: {
                name: { type: "string" },
                key: { type: "string", description: "Unique lowercase key (e.g. 'my-app')" },
                link: { type: "string", description: "External website URL" },
                description: { type: "string" },
                color: { type: "string" }
            },
            required: ["name", "key", "link"],
            additionalProperties: false
        }
    },
    {
        name: "list_categories",
        description: "List all post categories.",
        inputSchema: { type: "object", properties: {}, additionalProperties: false }
    },
    {
        name: "create_category",
        description: "Create a new post category.",
        inputSchema: {
            type: "object",
            properties: {
                name: { type: "string" },
                description: { type: "string" }
            },
            required: ["name"],
            additionalProperties: false
        }
    },
    {
        name: "list_posts",
        description:
            "List and filter posts by project_key, type (blog/guide/news/docs/changelog), status (draft/published/all), search query, and sort (latest/popular).",
        inputSchema: {
            type: "object",
            properties: {
                project_key: { type: "string" },
                type: { type: "string", enum: ["blog", "guide", "news", "docs", "changelog"] },
                status: { type: "string", enum: ["draft", "published", "all"] },
                search: { type: "string" },
                sort: { type: "string", enum: ["latest", "popular"] },
                page: { type: "number" },
                limit: { type: "number" }
            },
            additionalProperties: false
        }
    },
    {
        name: "get_post",
        description: "Get full details of a post by id or slug.",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string" },
                slug: { type: "string" }
            },
            additionalProperties: false
        }
    },
    {
        name: "create_post",
        description: "Create a new blog, guide, news, docs, or changelog post.",
        inputSchema: {
            type: "object",
            properties: {
                title: { type: "string" },
                description: { type: "string" },
                content_html: { type: "string" },
                type: { type: "string", enum: ["blog", "guide", "news", "docs", "changelog"] },
                project_keys: { type: "array", items: { type: "string" } },
                category_slug: { type: "string" },
                tags: { type: "array", items: { type: "string" } },
                thumbnail_url: { type: "string" },
                status: { type: "string", enum: ["draft", "published"] },
                is_featured: { type: "boolean" },
                author_name: { type: "string" },
                tldr: { type: "string" },
                faqs: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: { question: { type: "string" }, answer: { type: "string" } },
                        required: ["question", "answer"]
                    }
                },
                seo: {
                    type: "object",
                    properties: {
                        meta_title: { type: "string" },
                        meta_description: { type: "string" },
                        keywords: { type: "array", items: { type: "string" } },
                        canonical_url: { type: "string" }
                    }
                }
            },
            required: ["title", "description", "content_html"],
            additionalProperties: false
        }
    },
    {
        name: "update_post",
        description: "Update an existing post by id or slug.",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string" },
                slug: { type: "string" },
                title: { type: "string" },
                description: { type: "string" },
                content_html: { type: "string" },
                type: { type: "string", enum: ["blog", "guide", "news", "docs", "changelog"] },
                project_keys: { type: "array", items: { type: "string" } },
                category_slug: { type: "string" },
                tags: { type: "array", items: { type: "string" } },
                thumbnail_url: { type: "string" },
                status: { type: "string", enum: ["draft", "published"] },
                is_featured: { type: "boolean" },
                author_name: { type: "string" },
                tldr: { type: "string" },
                faqs: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: { question: { type: "string" }, answer: { type: "string" } },
                        required: ["question", "answer"]
                    }
                },
                seo: {
                    type: "object",
                    properties: {
                        meta_title: { type: "string" },
                        meta_description: { type: "string" },
                        keywords: { type: "array", items: { type: "string" } },
                        canonical_url: { type: "string" }
                    }
                }
            },
            additionalProperties: false
        }
    },
    {
        name: "publish_post",
        description: "Publish or set to draft a post by id or slug.",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string" },
                slug: { type: "string" },
                status: { type: "string", enum: ["published", "draft"] }
            },
            additionalProperties: false
        }
    },
    {
        name: "delete_post",
        description: "Delete a post permanently by id or slug.",
        inputSchema: {
            type: "object",
            properties: {
                id: { type: "string" },
                slug: { type: "string" }
            },
            additionalProperties: false
        }
    },
    {
        name: "list_assets",
        description: "List uploaded assets (images & documents).",
        inputSchema: {
            type: "object",
            properties: {
                kind: { type: "string", enum: ["all", "image", "document"] },
                search: { type: "string" },
                limit: { type: "number" }
            },
            additionalProperties: false
        }
    }
]

const MCP_RESOURCES = [
    {
        uri: "hub://stats",
        name: "Content Hub Statistics",
        description: "Live statistics of posts, projects, assets, and total viewers",
        mimeType: "application/json"
    },
    {
        uri: "hub://projects",
        name: "Hub Projects List",
        description: "All registered projects in the Content Hub",
        mimeType: "application/json"
    }
]

async function executeTool(name: string, args: Record<string, any> = {}) {
    switch (name) {
        case "get_hub_stats":
            return getHubStats()

        case "list_projects": {
            const list = await listProjectsWithStats(false)
            if (args.search) {
                const q = String(args.search).toLowerCase()
                return list.filter(
                    (p) => p.name.toLowerCase().includes(q) || p.key.toLowerCase().includes(q)
                )
            }
            return list
        }

        case "create_project":
            return createProject({
                name: args.name,
                key: args.key,
                link: args.link,
                description: args.description,
                color: args.color
            })

        case "list_categories":
            return listCategories()

        case "create_category":
            return createCategory({ name: args.name, description: args.description })

        case "list_posts":
            return queryPosts({
                projectKey: args.project_key,
                type: args.type,
                status: args.status || "all",
                q: args.search,
                sort: args.sort === "popular" ? "popular" : "latest",
                page: args.page || 1,
                limit: args.limit || 10
            })

        case "get_post": {
            const key = args.id || args.slug
            if (!key) throw new Error("Provide 'id' or 'slug'")
            const post = await getPostBySlugOrId(key, true)
            if (!post) throw new Error("Post not found")
            return post
        }

        case "create_post":
            return createPost({
                title: args.title,
                description: args.description,
                contentHtml: args.content_html,
                type: args.type,
                projectKeys: args.project_keys,
                categorySlug: args.category_slug,
                tags: args.tags,
                thumbnailUrl: args.thumbnail_url,
                status: args.status,
                isFeatured: args.is_featured,
                authorName: args.author_name,
                tldr: args.tldr,
                faqs: args.faqs,
                seo: args.seo
            })

        case "update_post": {
            const key = args.id || args.slug
            if (!key) throw new Error("Provide 'id' or 'slug'")
            return updatePost(key, {
                title: args.title,
                description: args.description,
                contentHtml: args.content_html,
                type: args.type,
                projectKeys: args.project_keys,
                categorySlug: args.category_slug,
                tags: args.tags,
                thumbnailUrl: args.thumbnail_url,
                status: args.status,
                isFeatured: args.is_featured,
                authorName: args.author_name,
                tldr: args.tldr,
                faqs: args.faqs,
                seo: args.seo
            })
        }

        case "publish_post": {
            const key = args.id || args.slug
            if (!key) throw new Error("Provide 'id' or 'slug'")
            return updatePost(key, { status: args.status === "draft" ? "draft" : "published" })
        }

        case "delete_post": {
            const key = args.id || args.slug
            if (!key) throw new Error("Provide 'id' or 'slug'")
            return deletePost(key)
        }

        case "list_assets":
            return listAssetsQuery({
                kind: args.kind,
                search: args.search,
                limit: args.limit || 20
            })

        default:
            throw new Error(`Unknown tool: ${name}`)
    }
}

export async function handleMcpRequest(req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
    const id = req.id ?? null

    if (req.method === "notifications/initialized" || req.method === "notifications/cancelled") {
        return null
    }

    try {
        switch (req.method) {
            case "initialize":
                return {
                    jsonrpc: "2.0",
                    id,
                    result: {
                        protocolVersion: "2024-11-05",
                        capabilities: { tools: {}, resources: {} },
                        serverInfo: { name: "blog-cms-hub-mcp", version: "2.0.0" }
                    }
                }

            case "ping":
                return { jsonrpc: "2.0", id, result: {} }

            case "tools/list":
                return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } }

            case "tools/call": {
                const toolName = req.params?.name
                const toolArgs = req.params?.arguments || {}
                if (!toolName) {
                    return {
                        jsonrpc: "2.0",
                        id,
                        error: { code: -32602, message: "Missing tool name" }
                    }
                }
                try {
                    const data = await executeTool(toolName, toolArgs)
                    return {
                        jsonrpc: "2.0",
                        id,
                        result: {
                            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
                            isError: false
                        }
                    }
                } catch (err) {
                    return {
                        jsonrpc: "2.0",
                        id,
                        result: {
                            content: [
                                {
                                    type: "text",
                                    text: err instanceof Error ? err.message : "Tool execution failed"
                                }
                            ],
                            isError: true
                        }
                    }
                }
            }

            case "resources/list":
                return { jsonrpc: "2.0", id, result: { resources: MCP_RESOURCES } }

            case "resources/read": {
                const uri = req.params?.uri
                if (uri === "hub://stats") {
                    const stats = await getHubStats()
                    return {
                        jsonrpc: "2.0",
                        id,
                        result: {
                            contents: [
                                {
                                    uri,
                                    mimeType: "application/json",
                                    text: JSON.stringify(stats, null, 2)
                                }
                            ]
                        }
                    }
                }
                if (uri === "hub://projects") {
                    const projects = await listProjectsWithStats(false)
                    return {
                        jsonrpc: "2.0",
                        id,
                        result: {
                            contents: [
                                {
                                    uri,
                                    mimeType: "application/json",
                                    text: JSON.stringify(projects, null, 2)
                                }
                            ]
                        }
                    }
                }
                return {
                    jsonrpc: "2.0",
                    id,
                    error: { code: -32602, message: `Unknown resource: ${uri}` }
                }
            }

            default:
                return {
                    jsonrpc: "2.0",
                    id,
                    error: { code: -32601, message: `Method not found: ${req.method}` }
                }
        }
    } catch (err) {
        return {
            jsonrpc: "2.0",
            id,
            error: {
                code: -32603,
                message: err instanceof Error ? err.message : "Internal error"
            }
        }
    }
}
