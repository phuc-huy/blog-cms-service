import { sqliteTable, text, integer, primaryKey, index } from "drizzle-orm/sqlite-core"

export const projects = sqliteTable(
    "projects",
    {
        id: text("id").primaryKey(),
        name: text("name").notNull(),
        key: text("key").notNull().unique(),
        link: text("link").notNull(),
        description: text("description").notNull().default(""),
        logoUrl: text("logo_url").notNull().default(""),
        color: text("color").notNull().default("#2563eb"),
        mountHost: text("mount_host").notNull().default(""),
        basePath: text("base_path").notNull().default("/blog"),
        themeConfigJson: text("theme_config_json").notNull().default("{}"),
        createdAt: text("created_at").notNull(),
        updatedAt: text("updated_at").notNull()
    },
    (t) => [index("idx_projects_key").on(t.key)]
)

export const categories = sqliteTable(
    "categories",
    {
        id: text("id").primaryKey(),
        name: text("name").notNull(),
        slug: text("slug").notNull().unique(),
        description: text("description").notNull().default(""),
        createdAt: text("created_at").notNull(),
        updatedAt: text("updated_at").notNull()
    },
    (t) => [index("idx_categories_slug").on(t.slug)]
)

export const posts = sqliteTable(
    "posts",
    {
        id: text("id").primaryKey(),
        postId: text("post_id").notNull().unique(),
        title: text("title").notNull(),
        slug: text("slug").notNull().unique(),
        description: text("description").notNull(),
        contentHtml: text("content_html").notNull(),
        thumbnailUrl: text("thumbnail_url").notNull().default(""),
        type: text("type").notNull().default("blog"),
        tagsJson: text("tags_json").notNull().default("[]"),
        categoryId: text("category_id").references(() => categories.id, {
            onDelete: "set null"
        }),
        status: text("status").notNull().default("draft"),
        isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
        views: integer("views").notNull().default(0),
        likes: integer("likes").notNull().default(0),
        readingTime: integer("reading_time").notNull().default(1),
        authorName: text("author_name").notNull().default("Editorial Team"),
        authorUserId: text("author_user_id"),
        tldr: text("tldr").notNull().default(""),
        faqsJson: text("faqs_json").notNull().default("[]"),
        seoJson: text("seo_json").notNull().default("{}"),
        scheduledAt: text("scheduled_at"),
        publishedAt: text("published_at"),
        deletedAt: text("deleted_at"),
        createdAt: text("created_at").notNull(),
        updatedAt: text("updated_at").notNull()
    },
    (t) => [
        index("idx_posts_status_pub").on(t.status, t.publishedAt, t.createdAt),
        index("idx_posts_type_status").on(t.type, t.status),
        index("idx_posts_category").on(t.categoryId, t.status),
        index("idx_posts_views").on(t.status, t.views)
    ]
)

export const postProjects = sqliteTable(
    "post_projects",
    {
        postId: text("post_id")
            .notNull()
            .references(() => posts.id, { onDelete: "cascade" }),
        projectId: text("project_id")
            .notNull()
            .references(() => projects.id, { onDelete: "cascade" })
    },
    (t) => [
        primaryKey({ columns: [t.postId, t.projectId] }),
        index("idx_post_projects_project").on(t.projectId)
    ]
)

export const slugRedirects = sqliteTable(
    "slug_redirects",
    {
        oldSlug: text("old_slug").primaryKey(),
        postId: text("post_id")
            .notNull()
            .references(() => posts.id, { onDelete: "cascade" }),
        createdAt: text("created_at").notNull()
    },
    (t) => [index("idx_slug_redirects_post").on(t.postId)]
)

export const postRevisions = sqliteTable(
    "post_revisions",
    {
        id: text("id").primaryKey(),
        postId: text("post_id")
            .notNull()
            .references(() => posts.id, { onDelete: "cascade" }),
        title: text("title").notNull(),
        description: text("description").notNull(),
        contentHtml: text("content_html").notNull(),
        editedBy: text("edited_by").notNull().default("Admin"),
        createdAt: text("created_at").notNull()
    },
    (t) => [index("idx_revisions_post").on(t.postId, t.createdAt)]
)

export const users = sqliteTable("users", {
    id: text("id").primaryKey(),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url").notNull().default(""),
    bio: text("bio").notNull().default(""),
    role: text("role").notNull().default("author"), // admin | editor | author
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull()
})

export const comments = sqliteTable(
    "comments",
    {
        id: text("id").primaryKey(),
        postId: text("post_id")
            .notNull()
            .references(() => posts.id, { onDelete: "cascade" }),
        authorName: text("author_name").notNull(),
        authorEmail: text("author_email").notNull().default(""),
        content: text("content").notNull(),
        status: text("status").notNull().default("pending"), // pending | approved | spam
        createdAt: text("created_at").notNull()
    },
    (t) => [index("idx_comments_post_status").on(t.postId, t.status, t.createdAt)]
)

export const subscribers = sqliteTable(
    "subscribers",
    {
        id: text("id").primaryKey(),
        projectId: text("project_id")
            .notNull()
            .references(() => projects.id, { onDelete: "cascade" }),
        email: text("email").notNull(),
        name: text("name").notNull().default(""),
        createdAt: text("created_at").notNull()
    },
    (t) => [index("idx_subscribers_proj_email").on(t.projectId, t.email)]
)

export const customRedirects = sqliteTable(
    "custom_redirects",
    {
        id: text("id").primaryKey(),
        projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
        fromPath: text("from_path").notNull(),
        toUrl: text("to_url").notNull(),
        statusCode: integer("status_code").notNull().default(301),
        hits: integer("hits").notNull().default(0),
        isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
        createdAt: text("created_at").notNull()
    },
    (t) => [index("idx_custom_redirects_from").on(t.fromPath)]
)

export const auditLogs = sqliteTable(
    "audit_logs",
    {
        id: text("id").primaryKey(),
        actorUsername: text("actor_username").notNull(),
        actorRole: text("actor_role").notNull(),
        action: text("action").notNull(),
        entityType: text("entity_type").notNull(),
        entityId: text("entity_id").notNull().default(""),
        summary: text("summary").notNull(),
        createdAt: text("created_at").notNull()
    },
    (t) => [index("idx_audit_logs_created").on(t.createdAt)]
)

export const assets = sqliteTable(
    "assets",
    {
        id: text("id").primaryKey(),
        filename: text("filename").notNull().unique(),
        originalName: text("original_name").notNull(),
        url: text("url").notNull(),
        mimeType: text("mime_type").notNull(),
        size: integer("size").notNull().default(0),
        width: integer("width"),
        height: integer("height"),
        alt: text("alt").notNull().default(""),
        projectId: text("project_id").references(() => projects.id, {
            onDelete: "set null"
        }),
        createdAt: text("created_at").notNull()
    },
    (t) => [index("idx_assets_created").on(t.createdAt)]
)
