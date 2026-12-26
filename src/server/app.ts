import { Hono } from "hono"
import { cors } from "hono/cors"
import { adminRoutes } from "./routes/admin"
import { authRoutes } from "./routes/auth"
import { mcpRoutes } from "./routes/mcp"
import { publicRoutes } from "./routes/public"

export const app = new Hono().basePath("/api")

app.use(
    "/posts/*",
    cors({
        origin: "*",
        allowMethods: ["GET", "POST", "OPTIONS"]
    })
)
app.use(
    "/projects",
    cors({
        origin: "*",
        allowMethods: ["GET", "OPTIONS"]
    })
)
app.use(
    "/subscribe",
    cors({
        origin: "*",
        allowMethods: ["POST", "OPTIONS"]
    })
)

app.route("/", publicRoutes)
app.route("/auth", authRoutes)
app.route("/nimda", adminRoutes)
app.route("/mcp", mcpRoutes)
