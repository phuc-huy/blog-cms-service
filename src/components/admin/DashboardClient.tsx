import React, { useEffect, useState } from "react"
import { Download, Eye, FileText, FolderKanban, Image as ImageIcon, Plus, TrendingUp } from "lucide-react"
import { POST_TYPE_META, formatViews } from "@/lib/config"

interface StatsData {
    summary: {
        totalPosts: number
        publishedPosts: number
        draftPosts: number
        totalDomains: number
        totalCategories: number
        totalAssets: number
        totalViews: number
    }
    byProject: {
        id: string
        name: string
        key: string
        color: string
        count: number
        publishedCount: number
        views: number
    }[]
    topPosts: {
        id: string
        title: string
        slug: string
        type: string
        status: string
        views: number
    }[]
}

export default function DashboardClient() {
    const [stats, setStats] = useState<StatsData | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetch("/api/nimda/stats")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => setStats(d))
            .finally(() => setLoading(false))
    }, [])

    return (
        <div className="space-y-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Tổng quan Content Hub</h1>
                    <p className="text-sm text-slate-500">
                        Astro SSR + Hono API + SQLite FTS5 + MCP Server cho AI Agent.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <a
                        href="/api/nimda/backup/export"
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Download className="h-4 w-4" />
                        Sao lưu JSON
                    </a>
                    <a
                        href="/nimda/assets"
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <ImageIcon className="h-4 w-4" />
                        Upload Assets
                    </a>
                    <a
                        href="/nimda/post/create"
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        <Plus className="h-4 w-4" />
                        Tạo bài viết
                    </a>
                </div>
            </div>

            {loading ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200" />
                    ))}
                </div>
            ) : stats ? (
                <>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-xl border bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                                <span>Tổng lượt xem (Viewers)</span>
                                <Eye className="h-4 w-4 text-blue-600" />
                            </div>
                            <div className="mt-2 text-3xl font-bold">
                                {stats.summary.totalViews.toLocaleString("vi-VN")}
                            </div>
                        </div>

                        <div className="rounded-xl border bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                                <span>Bài viết</span>
                                <FileText className="h-4 w-4 text-emerald-600" />
                            </div>
                            <div className="mt-2 text-3xl font-bold">{stats.summary.totalPosts}</div>
                            <div className="mt-1 text-xs text-slate-500">
                                {stats.summary.publishedPosts} xuất bản • {stats.summary.draftPosts} nháp
                            </div>
                        </div>

                        <div className="rounded-xl border bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                                <span>Dự án (Projects)</span>
                                <FolderKanban className="h-4 w-4 text-purple-600" />
                            </div>
                            <div className="mt-2 text-3xl font-bold">{stats.summary.totalDomains}</div>
                            <div className="mt-1 text-xs text-slate-500">
                                {stats.summary.totalCategories} danh mục
                            </div>
                        </div>

                        <div className="rounded-xl border bg-white p-5 shadow-sm">
                            <div className="flex items-center justify-between text-sm font-medium text-slate-500">
                                <span>Thư viện Assets</span>
                                <ImageIcon className="h-4 w-4 text-amber-600" />
                            </div>
                            <div className="mt-2 text-3xl font-bold">{stats.summary.totalAssets}</div>
                        </div>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <div className="rounded-xl border bg-white p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-bold">Bài viết theo Dự án</h2>
                                <a href="/nimda/domain" className="text-sm font-medium text-blue-600 hover:underline">
                                    Quản lý dự án
                                </a>
                            </div>
                            {stats.byProject.length === 0 ? (
                                <p className="text-sm text-slate-500">Chưa có dự án nào.</p>
                            ) : (
                                <div className="space-y-3">
                                    {stats.byProject.map((proj) => (
                                        <a
                                            key={proj.id}
                                            href={`/nimda/post?domain_id=${proj.id}`}
                                            className="flex items-center justify-between rounded-lg border p-3 hover:bg-slate-50"
                                        >
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className="h-3 w-3 rounded-full"
                                                    style={{ backgroundColor: proj.color || "#2563eb" }}
                                                />
                                                <div>
                                                    <div className="font-medium">{proj.name}</div>
                                                    <div className="text-xs text-slate-500">
                                                        {proj.publishedCount} xuất bản / {proj.count} tổng
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 text-sm font-medium text-slate-600">
                                                <Eye className="h-4 w-4" />
                                                {formatViews(proj.views)}
                                            </div>
                                        </a>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="rounded-xl border bg-white p-6 shadow-sm">
                            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
                                <TrendingUp className="h-5 w-5 text-blue-600" />
                                Top bài viết nhiều lượt xem
                            </h2>
                            {stats.topPosts.length === 0 ? (
                                <p className="text-sm text-slate-500">Chưa có bài viết nào.</p>
                            ) : (
                                <div className="space-y-3">
                                    {stats.topPosts.map((post) => {
                                        const t = POST_TYPE_META[post.type || "blog"] || POST_TYPE_META.blog
                                        return (
                                            <div
                                                key={post.id}
                                                className="flex items-center justify-between gap-3 rounded-lg border p-3"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <a
                                                        href={`/nimda/post/edit/${post.id}`}
                                                        className="block truncate font-medium hover:underline"
                                                    >
                                                        {post.title}
                                                    </a>
                                                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                                                        <span className={`rounded border px-1.5 py-0.5 ${t.badgeClass}`}>
                                                            {t.label}
                                                        </span>
                                                        <span>{post.status === "published" ? "Đã xuất bản" : "Nháp"}</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1 text-sm font-semibold">
                                                    <Eye className="h-4 w-4 text-slate-400" />
                                                    {post.views.toLocaleString("vi-VN")}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            ) : null}
        </div>
    )
}
