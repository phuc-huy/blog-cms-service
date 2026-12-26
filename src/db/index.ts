import fs from "node:fs"
import path from "node:path"
import { createClient, type Client } from "@libsql/client"
import { drizzle } from "drizzle-orm/libsql"
import * as schema from "./schema"

const databaseUrl = process.env.DATABASE_URL || "file:./data/hub.db"

if (databaseUrl.startsWith("file:")) {
    const filePath = databaseUrl.replace(/^file:/, "")
    const dir = path.dirname(path.resolve(filePath))
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
    }
}

const globalForDb = globalThis as unknown as {
    libsqlClient?: Client
    dbInitialized?: boolean
    dbInitPromise?: Promise<void>
}

export const client: Client =
    globalForDb.libsqlClient ??
    createClient({
        url: databaseUrl
    })

globalForDb.libsqlClient = client

export const db = drizzle(client, { schema })

export async function ensureDb(): Promise<void> {
    if (globalForDb.dbInitialized) return
    if (globalForDb.dbInitPromise) return globalForDb.dbInitPromise

    globalForDb.dbInitPromise = (async () => {
        await client.executeMultiple(`
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                key TEXT NOT NULL UNIQUE,
                link TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                logo_url TEXT NOT NULL DEFAULT '',
                color TEXT NOT NULL DEFAULT '#2563eb',
                mount_host TEXT NOT NULL DEFAULT '',
                base_path TEXT NOT NULL DEFAULT '/blog',
                theme_config_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_projects_key ON projects(key);

            CREATE TABLE IF NOT EXISTS categories (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                slug TEXT NOT NULL UNIQUE,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);

            CREATE TABLE IF NOT EXISTS posts (
                id TEXT PRIMARY KEY,
                post_id TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                slug TEXT NOT NULL UNIQUE,
                description TEXT NOT NULL,
                content_html TEXT NOT NULL,
                thumbnail_url TEXT NOT NULL DEFAULT '',
                type TEXT NOT NULL DEFAULT 'blog',
                tags_json TEXT NOT NULL DEFAULT '[]',
                category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
                status TEXT NOT NULL DEFAULT 'draft',
                is_featured INTEGER NOT NULL DEFAULT 0,
                views INTEGER NOT NULL DEFAULT 0,
                likes INTEGER NOT NULL DEFAULT 0,
                reading_time INTEGER NOT NULL DEFAULT 1,
                author_name TEXT NOT NULL DEFAULT 'Editorial Team',
                author_user_id TEXT,
                tldr TEXT NOT NULL DEFAULT '',
                faqs_json TEXT NOT NULL DEFAULT '[]',
                seo_json TEXT NOT NULL DEFAULT '{}',
                scheduled_at TEXT,
                published_at TEXT,
                deleted_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_posts_status_pub ON posts(status, published_at, created_at);
            CREATE INDEX IF NOT EXISTS idx_posts_type_status ON posts(type, status);
            CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category_id, status);
            CREATE INDEX IF NOT EXISTS idx_posts_views ON posts(status, views);

            CREATE TABLE IF NOT EXISTS post_projects (
                post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                PRIMARY KEY (post_id, project_id)
            );
            CREATE INDEX IF NOT EXISTS idx_post_projects_project ON post_projects(project_id);

            CREATE TABLE IF NOT EXISTS assets (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL UNIQUE,
                original_name TEXT NOT NULL,
                url TEXT NOT NULL,
                mime_type TEXT NOT NULL,
                size INTEGER NOT NULL DEFAULT 0,
                width INTEGER,
                height INTEGER,
                alt TEXT NOT NULL DEFAULT '',
                project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_assets_created ON assets(created_at);

            CREATE TABLE IF NOT EXISTS slug_redirects (
                old_slug TEXT PRIMARY KEY,
                post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_slug_redirects_post ON slug_redirects(post_id);

            CREATE TABLE IF NOT EXISTS post_revisions (
                id TEXT PRIMARY KEY,
                post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                content_html TEXT NOT NULL,
                edited_by TEXT NOT NULL DEFAULT 'Admin',
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_revisions_post ON post_revisions(post_id, created_at);

            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL,
                avatar_url TEXT NOT NULL DEFAULT '',
                bio TEXT NOT NULL DEFAULT '',
                role TEXT NOT NULL DEFAULT 'author',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS comments (
                id TEXT PRIMARY KEY,
                post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
                author_name TEXT NOT NULL,
                author_email TEXT NOT NULL DEFAULT '',
                content TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_comments_post_status ON comments(post_id, status, created_at);

            CREATE TABLE IF NOT EXISTS subscribers (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                email TEXT NOT NULL,
                name TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_subscribers_proj_email ON subscribers(project_id, email);

            CREATE TABLE IF NOT EXISTS custom_redirects (
                id TEXT PRIMARY KEY,
                project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
                from_path TEXT NOT NULL,
                to_url TEXT NOT NULL,
                status_code INTEGER NOT NULL DEFAULT 301,
                hits INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_custom_redirects_from ON custom_redirects(from_path);

            CREATE TABLE IF NOT EXISTS audit_logs (
                id TEXT PRIMARY KEY,
                actor_username TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                action TEXT NOT NULL,
                entity_type TEXT NOT NULL,
                entity_id TEXT NOT NULL DEFAULT '',
                summary TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);

            CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(
                post_id UNINDEXED,
                title,
                description,
                tags,
                tldr
            );
        `)
        // Safe migrations for existing SQLite databases
        const alterStatements = [
            "ALTER TABLE projects ADD COLUMN mount_host TEXT NOT NULL DEFAULT ''",
            "ALTER TABLE projects ADD COLUMN base_path TEXT NOT NULL DEFAULT '/blog'",
            "ALTER TABLE projects ADD COLUMN theme_config_json TEXT NOT NULL DEFAULT '{}'",
            "ALTER TABLE posts ADD COLUMN scheduled_at TEXT",
            "ALTER TABLE posts ADD COLUMN deleted_at TEXT",
            "ALTER TABLE posts ADD COLUMN author_user_id TEXT",
            "ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''",
            "ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''",
            "ALTER TABLE posts ADD COLUMN likes INTEGER NOT NULL DEFAULT 0"
        ]
        for (const stmt of alterStatements) {
            try {
                await client.execute(stmt)
            } catch {
                // column already exists
            }
        }
        globalForDb.dbInitialized = true
    })()

    return globalForDb.dbInitPromise
}

export async function syncPostFts(post: {
    id: string
    title: string
    description: string
    tags: string[]
    tldr: string
}) {
    await ensureDb()
    await client.execute({
        sql: "DELETE FROM posts_fts WHERE post_id = ?",
        args: [post.id]
    })
    await client.execute({
        sql: "INSERT INTO posts_fts (post_id, title, description, tags, tldr) VALUES (?, ?, ?, ?, ?)",
        args: [
            post.id,
            post.title,
            post.description,
            post.tags.join(" "),
            post.tldr || ""
        ]
    })
}

export async function removePostFts(postId: string) {
    await ensureDb()
    await client.execute({
        sql: "DELETE FROM posts_fts WHERE post_id = ?",
        args: [postId]
    })
}
