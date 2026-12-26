import { useCallback, useEffect, useState } from "react"
import {
    Copy,
    ExternalLink,
    Eye,
    Image as ImageIcon,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Trash2
} from "lucide-react"
import { POST_TYPE_META } from "@/lib/config"

interface ProjectOpt {
    id: string
    name: string
    key: string
}

interface CategoryOpt {
    id: string
    name: string
    slug: string
}

interface PostRow {
    id: string
    title: string
    slug: string
    thumbnailUrl: string
    type: string
    status: string
    views: number
    likes?: number
    createdAt: string
    projects: ProjectOpt[]
    category: CategoryOpt | null
}

export default function PostsManagerClient() {
    const initialDomain =
        typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("domain_id") || ""
            : ""

    const [posts, setPosts] = useState<PostRow[]>([])
    const [projects, setProjects] = useState<ProjectOpt[]>([])
    const [categories, setCategories] = useState<CategoryOpt[]>([])
    const [loading, setLoading] = useState(true)
    const [trashedMode, setTrashedMode] = useState(false)
    const [selectedIds, setSelectedIds] = useState<string[]>([])
    const [domainFilter, setDomainFilter] = useState(initialDomain)
    const [categoryFilter, setCategoryFilter] = useState("")
    const [typeFilter, setTypeFilter] = useState("")
    const [statusFilter, setStatusFilter] = useState("")
    const [dateFrom, setDateFrom] = useState("")
    const [dateTo, setDateTo] = useState("")
    const [sortBy, setSortBy] = useState("latest")
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [total, setTotal] = useState(0)

    useEffect(() => {
        Promise.all([fetch("/api/nimda/domain"), fetch("/api/nimda/category")])
            .then(async ([dRes, cRes]) => {
                if (dRes.ok) setProjects(await dRes.json())
                if (cRes.ok) setCategories(await cRes.json())
            })
            .catch(() => {})
    }, [])

    const fetchPosts = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: "10",
                sort: sortBy
            })
            if (trashedMode) params.set("trashed", "true")
            if (domainFilter) params.set("domain_id", domainFilter)
            if (categoryFilter) params.set("category_id", categoryFilter)
            if (typeFilter) params.set("type", typeFilter)
            if (statusFilter) params.set("status", statusFilter)
            if (dateFrom) params.set("date_from", dateFrom)
            if (dateTo) params.set("date_to", dateTo)
            if (search) params.set("search", search)

            const res = await fetch(`/api/nimda/post?${params.toString()}`)
            if (res.ok) {
                const json = await res.json()
                setPosts(json.data || [])
                setTotalPages(json.totalPages || 1)
                setTotal(json.total || 0)
                setSelectedIds([])
            }
        } finally {
            setLoading(false)
        }
    }, [page, trashedMode, domainFilter, categoryFilter, typeFilter, statusFilter, dateFrom, dateTo, sortBy, search])

    useEffect(() => {
        const timer = setTimeout(fetchPosts, 200)
        return () => clearTimeout(timer)
    }, [fetchPosts])

    const handleDelete = async (post: PostRow) => {
        const msg = trashedMode
            ? `Xóa VĨNH VIỄN bài viết "${post.title}"?`
            : `Đưa bài viết "${post.title}" vào thùng rác?`
        if (!window.confirm(msg)) return
        const res = await fetch(
            `/api/nimda/post/${post.id}${trashedMode ? "?permanent=true" : ""}`,
            { method: "DELETE" }
        )
        if (res.ok) fetchPosts()
    }

    const handleRestore = async (post: PostRow) => {
        const res = await fetch(`/api/nimda/post/${post.id}/restore`, { method: "POST" })
        if (res.ok) fetchPosts()
    }

    const handleDuplicate = async (post: PostRow) => {
        const res = await fetch(`/api/nimda/post/${post.id}/duplicate`, { method: "POST" })
        if (res.ok) fetchPosts()
    }

    const handleBulk = async (action: "publish" | "draft" | "trash" | "restore" | "delete") => {
        if (selectedIds.length === 0) return
        if (action === "delete" && !window.confirm(`Xóa vĩnh viễn ${selectedIds.length} bài viết?`)) {
            return
        }
        const res = await fetch("/api/nimda/post/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: selectedIds, action })
        })
        if (res.ok) fetchPosts()
    }

    const toggleAll = () => {
        if (selectedIds.length === posts.length) {
            setSelectedIds([])
        } else {
            setSelectedIds(posts.map((p) => p.id))
        }
    }

    const toggleOne = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        )
    }

    return (
        <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-xl font-bold">
                        {trashedMode ? `Thùng rác (${total})` : `Quản lý Bài viết (${total})`}
                    </h1>
                    <p className="text-sm text-slate-500">
                        Lọc theo dự án, loại bài viết, thao tác hàng loạt, nhân bản và khôi phục thùng rác.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setTrashedMode((v) => !v)
                            setPage(1)
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium ${
                            trashedMode
                                ? "border-red-200 bg-red-50 text-red-700"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        <Trash2 className="h-4 w-4" />
                        {trashedMode ? "Quay lại danh sách" : "Thùng rác"}
                    </button>
                    <a
                        href="/nimda/post/create"
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        <Plus className="h-4 w-4" />
                        Tạo bài viết mới
                    </a>
                </div>
            </div>

            {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs">
                    <span className="font-semibold text-blue-900">
                        Đã chọn {selectedIds.length} bài:
                    </span>
                    {!trashedMode ? (
                        <>
                            <button
                                type="button"
                                onClick={() => handleBulk("publish")}
                                className="rounded bg-emerald-600 px-2.5 py-1 font-medium text-white hover:bg-emerald-700"
                            >
                                Xuất bản
                            </button>
                            <button
                                type="button"
                                onClick={() => handleBulk("draft")}
                                className="rounded bg-slate-700 px-2.5 py-1 font-medium text-white hover:bg-slate-800"
                            >
                                Chuyển nháp
                            </button>
                            <button
                                type="button"
                                onClick={() => handleBulk("trash")}
                                className="rounded bg-red-600 px-2.5 py-1 font-medium text-white hover:bg-red-700"
                            >
                                Đưa vào thùng rác
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={() => handleBulk("restore")}
                                className="rounded bg-blue-600 px-2.5 py-1 font-medium text-white hover:bg-blue-700"
                            >
                                Khôi phục
                            </button>
                            <button
                                type="button"
                                onClick={() => handleBulk("delete")}
                                className="rounded bg-red-600 px-2.5 py-1 font-medium text-white hover:bg-red-700"
                            >
                                Xóa vĩnh viễn
                            </button>
                        </>
                    )}
                </div>
            )}

            <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                    <div className="relative lg:col-span-2">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value)
                                setPage(1)
                            }}
                            placeholder="Tìm tiêu đề, mô tả..."
                            className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
                        />
                    </div>

                    <select
                        value={domainFilter}
                        onChange={(e) => {
                            setDomainFilter(e.target.value)
                            setPage(1)
                        }}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                        <option value="">Tất cả dự án</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={categoryFilter}
                        onChange={(e) => {
                            setCategoryFilter(e.target.value)
                            setPage(1)
                        }}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                        <option value="">Tất cả Topic / Danh mục</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={typeFilter}
                        onChange={(e) => {
                            setTypeFilter(e.target.value)
                            setPage(1)
                        }}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                        <option value="">Tất cả loại</option>
                        <option value="blog">Blog</option>
                        <option value="guide">Guide</option>
                        <option value="news">News</option>
                        <option value="docs">Docs</option>
                        <option value="changelog">Changelog</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => {
                            setStatusFilter(e.target.value)
                            setPage(1)
                        }}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                        <option value="">Tất cả trạng thái</option>
                        <option value="published">Đã xuất bản</option>
                        <option value="draft">Nháp</option>
                    </select>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span>Từ ngày:</span>
                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => {
                                setDateFrom(e.target.value)
                                setPage(1)
                            }}
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                        />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span>Đến ngày:</span>
                        <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => {
                                setDateTo(e.target.value)
                                setPage(1)
                            }}
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                        />
                    </div>

                    <select
                        value={sortBy}
                        onChange={(e) => {
                            setSortBy(e.target.value)
                            setPage(1)
                        }}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
                    >
                        <option value="latest">Sắp xếp: Mới nhất</option>
                        <option value="oldest">Sắp xếp: Cũ nhất</option>
                        <option value="popular">Sắp xếp: Lượt xem cao → thấp</option>
                        <option value="views_asc">Sắp xếp: Lượt xem thấp → cao</option>
                        <option value="title_asc">Sắp xếp: Tiêu đề A → Z</option>
                    </select>

                    {(domainFilter || categoryFilter || typeFilter || statusFilter || dateFrom || dateTo || search || sortBy !== "latest") && (
                        <button
                            type="button"
                            onClick={() => {
                                setDomainFilter("")
                                setCategoryFilter("")
                                setTypeFilter("")
                                setStatusFilter("")
                                setDateFrom("")
                                setDateTo("")
                                setSearch("")
                                setSortBy("latest")
                                setPage(1)
                            }}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                            Xóa bộ lọc
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="space-y-2">
                    <div className="h-12 animate-pulse rounded bg-slate-100" />
                    <div className="h-12 animate-pulse rounded bg-slate-100" />
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                            <tr>
                                <th className="w-8 px-3 py-3">
                                    <input
                                        type="checkbox"
                                        checked={posts.length > 0 && selectedIds.length === posts.length}
                                        onChange={toggleAll}
                                        className="h-4 w-4 rounded border-slate-300"
                                    />
                                </th>
                                <th className="px-3 py-3">Bài viết</th>
                                <th className="px-3 py-3">Loại / Topic</th>
                                <th className="px-3 py-3">Dự án</th>
                                <th className="px-3 py-3">Trạng thái</th>
                                <th className="px-3 py-3">Lượt xem</th>
                                <th className="px-3 py-3">Ngày tạo</th>
                                <th className="px-3 py-3 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {posts.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="py-8 text-center text-slate-500">
                                        {trashedMode ? "Thùng rác trống." : "Không tìm thấy bài viết nào."}
                                    </td>
                                </tr>
                            ) : (
                                posts.map((post) => {
                                    const t = POST_TYPE_META[post.type || "blog"] || POST_TYPE_META.blog
                                    return (
                                        <tr key={post.id} className="hover:bg-slate-50/70">
                                            <td className="px-3 py-3">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedIds.includes(post.id)}
                                                    onChange={() => toggleOne(post.id)}
                                                    className="h-4 w-4 rounded border-slate-300"
                                                />
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="flex items-center gap-3">
                                                    {post.thumbnailUrl ? (
                                                        <img
                                                            src={post.thumbnailUrl}
                                                            alt={post.title}
                                                            className="h-10 w-16 rounded border object-cover shrink-0"
                                                        />
                                                    ) : (
                                                        <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded bg-slate-100">
                                                            <ImageIcon className="h-4 w-4 text-slate-400" />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <a
                                                            href={`/nimda/post/edit/${post.id}`}
                                                            className="font-medium hover:underline line-clamp-1"
                                                        >
                                                            {post.title}
                                                        </a>
                                                        <div className="text-xs text-slate-400 truncate max-w-[260px]">
                                                            /{post.slug}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="flex flex-col items-start gap-1">
                                                    <span className={`rounded border px-2 py-0.5 text-xs font-medium ${t.badgeClass}`}>
                                                        {t.label}
                                                    </span>
                                                    {post.category && (
                                                        <span className="text-[11px] text-slate-500">
                                                            {post.category.name}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="flex flex-wrap gap-1">
                                                    {post.projects.length > 0 ? (
                                                        post.projects.map((p) => (
                                                            <span
                                                                key={p.id}
                                                                className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                                                            >
                                                                {p.name}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="text-xs text-slate-400">—</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3">
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                                        post.status === "published"
                                                            ? "bg-emerald-50 text-emerald-700"
                                                            : "bg-slate-100 text-slate-600"
                                                    }`}
                                                >
                                                    {post.status === "published" ? "Đã xuất bản" : "Nháp"}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="inline-flex items-center gap-1 font-medium">
                                                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                                                        {post.views.toLocaleString("vi-VN")}
                                                    </span>
                                                    <span
                                                        className="inline-flex items-center gap-0.5 text-xs text-slate-500"
                                                        title="Lượt đánh giá hữu ích"
                                                    >
                                                        👍 {(post.likes ?? 0).toLocaleString("vi-VN")}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                                                {new Date(post.createdAt).toLocaleDateString("vi-VN")}
                                            </td>
                                            <td className="px-3 py-3 text-right space-x-1 whitespace-nowrap">
                                                {trashedMode ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRestore(post)}
                                                        className="inline-flex rounded p-1.5 text-blue-600 hover:bg-blue-50"
                                                        title="Khôi phục"
                                                    >
                                                        <RotateCcw className="h-4 w-4" />
                                                    </button>
                                                ) : (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={async () => {
                                                                const res = await fetch(
                                                                    `/api/nimda/post/${post.id}/preview-link`
                                                                )
                                                                if (res.ok) {
                                                                    const j = await res.json()
                                                                    window.open(j.previewPath, "_blank")
                                                                }
                                                            }}
                                                            className="inline-flex rounded p-1.5 text-blue-600 hover:bg-blue-50"
                                                            title="Xem trước bài viết (Preview)"
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </button>
                                                        {post.status === "published" && (
                                                            <a
                                                                href={`/api/posts/${post.slug}`}
                                                                target="_blank"
                                                                className="inline-flex rounded p-1.5 text-slate-600 hover:bg-slate-100"
                                                                title="Xem JSON API bài viết"
                                                            >
                                                                <ExternalLink className="h-4 w-4" />
                                                            </a>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDuplicate(post)}
                                                            className="inline-flex rounded p-1.5 text-slate-600 hover:bg-slate-100"
                                                            title="Nhân bản bài viết"
                                                        >
                                                            <Copy className="h-4 w-4" />
                                                        </button>
                                                        <a
                                                            href={`/nimda/post/edit/${post.id}`}
                                                            className="inline-flex rounded p-1.5 text-slate-600 hover:bg-slate-100"
                                                            title="Chỉnh sửa"
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </a>
                                                    </>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(post)}
                                                    className="inline-flex rounded p-1.5 text-red-600 hover:bg-red-50"
                                                    title={trashedMode ? "Xóa vĩnh viễn" : "Đưa vào thùng rác"}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {totalPages > 1 && (
                <div className="flex items-center justify-between border-t pt-4 text-sm">
                    <span className="text-slate-500">
                        Trang {page} / {totalPages}
                    </span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => p - 1)}
                            className="rounded-lg border px-3 py-1.5 disabled:opacity-50"
                        >
                            Trước
                        </button>
                        <button
                            type="button"
                            disabled={page >= totalPages}
                            onClick={() => setPage((p) => p + 1)}
                            className="rounded-lg border px-3 py-1.5 disabled:opacity-50"
                        >
                            Tiếp
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
