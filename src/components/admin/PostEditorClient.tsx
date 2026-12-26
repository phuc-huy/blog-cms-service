import { useEffect, useState, type FormEvent } from "react"
import { Eye, History, Image as ImageIcon, Loader2, Plus, RotateCcw, Save, Sparkles, Trash2, X } from "lucide-react"
import RichTextEditor from "./RichTextEditor"
import AssetPickerModal from "./AssetPickerModal"

interface Option {
    id: string
    name: string
}

interface RevisionItem {
    id: string
    title: string
    description: string
    editedBy: string
    createdAt: string
}

interface PostEditorClientProps {
    mode: "create" | "edit"
    postId?: string
}

export default function PostEditorClient({ mode, postId }: PostEditorClientProps) {
    const [loading, setLoading] = useState(mode === "edit")
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [title, setTitle] = useState("")
    const [slug, setSlug] = useState("")
    const [description, setDescription] = useState("")
    const [contentHtml, setContentHtml] = useState("")
    const [thumbnailUrl, setThumbnailUrl] = useState("")
    const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [postType, setPostType] = useState("blog")
    const initialScheduled =
        mode === "create" && typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("scheduled")
            : null
    const [status, setStatus] = useState("draft")
    const [scheduledAt, setScheduledAt] = useState(
        initialScheduled ? `${initialScheduled}T09:00` : ""
    )
    const [isFeatured, setIsFeatured] = useState(false)
    const [authorName, setAuthorName] = useState("Editorial Team")
    const [tagsInput, setTagsInput] = useState("")
    const [categoryId, setCategoryId] = useState("")
    const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([])

    // SEO & GEO
    const [tldr, setTldr] = useState("")
    const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>([])
    const [metaTitle, setMetaTitle] = useState("")
    const [metaDescription, setMetaDescription] = useState("")
    const [metaKeywords, setMetaKeywords] = useState("")
    const [canonicalUrl, setCanonicalUrl] = useState("")

    const [projects, setProjects] = useState<Option[]>([])
    const [categories, setCategories] = useState<Option[]>([])
    const [assetModalOpen, setAssetModalOpen] = useState(false)
    const [revisionsOpen, setRevisionsOpen] = useState(false)
    const [revisions, setRevisions] = useState<RevisionItem[]>([])

    useEffect(() => {
        Promise.all([fetch("/api/nimda/domain"), fetch("/api/nimda/category")])
            .then(async ([pRes, cRes]) => {
                if (pRes.ok) setProjects(await pRes.json())
                if (cRes.ok) setCategories(await cRes.json())
            })
            .catch(() => {})
    }, [])

    useEffect(() => {
        if (mode !== "edit" || !postId) return
        fetch(`/api/nimda/post/${postId}`)
            .then(async (res) => {
                if (!res.ok) throw new Error("Không thể tải bài viết")
                return res.json()
            })
            .then((data) => {
                setTitle(data.title || "")
                setSlug(data.slug || "")
                setDescription(data.description || "")
                setContentHtml(data.contentHtml || "")
                setThumbnailUrl(data.thumbnailUrl || "")
                setPreviewUrl(data.thumbnailUrl || null)
                setPostType(data.type || "blog")
                setStatus(data.status || "draft")
                setScheduledAt(
                    data.scheduledAt ? new Date(data.scheduledAt).toISOString().slice(0, 16) : ""
                )
                setIsFeatured(Boolean(data.isFeatured))
                setAuthorName(data.authorName || "Editorial Team")
                setTagsInput((data.tags || []).join(", "))
                setCategoryId(data.category?.id || "")
                setSelectedProjectIds((data.projects || []).map((p: any) => p.id))
                setTldr(data.tldr || "")
                setFaqs(data.faqs || [])
                setMetaTitle(data.seo?.meta_title || "")
                setMetaDescription(data.seo?.meta_description || "")
                setMetaKeywords((data.seo?.keywords || []).join(", "))
                setCanonicalUrl(data.seo?.canonical_url || "")
            })
            .catch((err) => setError(err instanceof Error ? err.message : "Error"))
            .finally(() => setLoading(false))
    }, [mode, postId])

    const toggleProject = (id: string) => {
        setSelectedProjectIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        )
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setSaving(true)
        setError(null)
        try {
            let finalThumb = thumbnailUrl
            if (thumbnailFile) {
                const fd = new FormData()
                fd.append("files", thumbnailFile)
                const upRes = await fetch("/api/nimda/upload", { method: "POST", body: fd })
                if (!upRes.ok) throw new Error("Upload thumbnail thất bại")
                const upJson = await upRes.json()
                if (upJson.filePaths?.[0]) finalThumb = upJson.filePaths[0]
            }

            const payload = {
                title,
                ...(slug.trim() ? { slug: slug.trim() } : {}),
                description,
                content_html: contentHtml,
                thumbnail_url: finalThumb,
                type: postType,
                status,
                scheduled_at:
                    status === "draft" && scheduledAt ? new Date(scheduledAt).toISOString() : null,
                is_featured: isFeatured,
                author_name: authorName,
                tags: tagsInput
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                category_id: categoryId || null,
                domain_ids: selectedProjectIds,
                tldr,
                faqs: faqs.filter((f) => f.question.trim() && f.answer.trim()),
                seo: {
                    meta_title: metaTitle,
                    meta_description: metaDescription,
                    keywords: metaKeywords
                        .split(",")
                        .map((k) => k.trim())
                        .filter(Boolean),
                    canonical_url: canonicalUrl
                }
            }

            const url = mode === "edit" && postId ? `/api/nimda/post/${postId}` : "/api/nimda/post"
            const method = mode === "edit" ? "PUT" : "POST"
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            })
            if (!res.ok) {
                const j = await res.json().catch(() => ({}))
                throw new Error(j.message || "Không thể lưu bài viết")
            }
            window.location.href = "/nimda/post"
        } catch (err) {
            setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra")
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return <div className="p-8 text-center text-slate-500">Đang tải bài viết...</div>
    }

    return (
        <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6">
            <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                    <div>
                        <h1 className="text-xl font-bold">
                            {mode === "edit" ? "Chỉnh sửa Bài viết" : "Tạo Bài viết mới"}
                        </h1>
                        <p className="text-sm text-slate-500">
                            Đăng Blog, Guide, News, Docs hoặc Changelog lên Content Hub.
                        </p>
                    </div>
                    {mode === "edit" && postId && (
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={async () => {
                                    const res = await fetch(`/api/nimda/post/${postId}/preview-link`)
                                    if (res.ok) {
                                        const j = await res.json()
                                        window.open(j.previewPath, "_blank")
                                    }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                                <Eye className="h-3.5 w-3.5" />
                                Xem trước (Preview)
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const res = await fetch(`/api/nimda/post/${postId}/revisions`)
                                    if (res.ok) {
                                        const j = await res.json()
                                        setRevisions(j.data || [])
                                        setRevisionsOpen(true)
                                    }
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                                <History className="h-3.5 w-3.5" />
                                Lịch sử sửa
                            </button>
                        </div>
                    )}
                </div>

                {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-medium mb-1">Tiêu đề *</label>
                        <input
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                            placeholder="Nhập tiêu đề bài viết..."
                            className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">
                            URL Slug (tùy chọn — để trống sẽ tự sinh)
                        </label>
                        <input
                            value={slug}
                            onChange={(e) => setSlug(e.target.value)}
                            placeholder="vd: huong-dan-seo-2026"
                            className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-blue-500 focus:outline-none"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1">Mô tả ngắn *</label>
                    <textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        required
                        placeholder="Mô tả ngắn hiển thị trên thẻ bài viết..."
                        className="w-full rounded-lg border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none"
                    />
                </div>

                <div className="grid gap-4 sm:grid-cols-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Loại nội dung</label>
                        <select
                            value={postType}
                            onChange={(e) => setPostType(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                        >
                            <option value="blog">Blog</option>
                            <option value="guide">Guide (Hướng dẫn)</option>
                            <option value="news">News (Tin tức)</option>
                            <option value="docs">Docs (Tài liệu)</option>
                            <option value="changelog">Changelog</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Danh mục</label>
                        <select
                            value={categoryId}
                            onChange={(e) => setCategoryId(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                        >
                            <option value="">Không chọn</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Trạng thái</label>
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                        >
                            <option value="draft">Bản nháp (Draft)</option>
                            <option value="published">Xuất bản (Published)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Tác giả</label>
                        <input
                            value={authorName}
                            onChange={(e) => setAuthorName(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                        />
                    </div>
                </div>

                {status === "draft" && (
                    <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                        <label className="block text-xs font-semibold text-blue-900 mb-1">
                            Hẹn giờ tự động xuất bản (tùy chọn)
                        </label>
                        <input
                            type="datetime-local"
                            value={scheduledAt}
                            onChange={(e) => setScheduledAt(e.target.value)}
                            className="h-9 rounded-lg border border-blue-200 bg-white px-3 text-sm"
                        />
                    </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-medium mb-1">Tags (phân cách dấu phẩy)</label>
                        <input
                            value={tagsInput}
                            onChange={(e) => setTagsInput(e.target.value)}
                            placeholder="astro, sqlite, seo"
                            className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                        />
                    </div>
                    <div className="flex items-end pb-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium">
                            <input
                                type="checkbox"
                                checked={isFeatured}
                                onChange={(e) => setIsFeatured(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300"
                            />
                            Đánh dấu bài viết nổi bật (Featured)
                        </label>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1">Thuộc Dự án</label>
                    <div className="flex flex-wrap gap-3 rounded-lg border bg-slate-50 p-3">
                        {projects.length === 0 ? (
                            <span className="text-sm text-slate-500">Chưa có dự án nào.</span>
                        ) : (
                            projects.map((p) => (
                                <label key={p.id} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={selectedProjectIds.includes(p.id)}
                                        onChange={() => toggleProject(p.id)}
                                        className="h-4 w-4 rounded border-slate-300"
                                    />
                                    <span>{p.name}</span>
                                </label>
                            ))
                        )}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1">Ảnh đại diện (Thumbnail)</label>
                    <div className="flex flex-wrap items-center gap-3">
                        <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                                const f = e.target.files?.[0]
                                if (f) {
                                    setThumbnailFile(f)
                                    setPreviewUrl(URL.createObjectURL(f))
                                }
                            }}
                            className="text-sm"
                        />
                        <button
                            type="button"
                            onClick={() => setAssetModalOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
                        >
                            <ImageIcon className="h-4 w-4" />
                            Chọn từ Assets
                        </button>
                    </div>
                    {previewUrl && (
                        <img
                            src={previewUrl}
                            alt="Thumbnail preview"
                            className="mt-3 h-40 rounded-lg border object-cover"
                        />
                    )}
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1">Nội dung bài viết *</label>
                    <RichTextEditor initialContent={contentHtml} onChange={setContentHtml} />
                </div>
            </div>

            {/* SEO & GEO */}
            <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
                <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold">
                        <Sparkles className="h-5 w-5 text-blue-600" />
                        Tối ưu SEO & GEO (AI Search)
                    </h2>
                    <p className="text-sm text-slate-500">
                        TL;DR và FAQ giúp Google AI Overview, ChatGPT, Perplexity trích dẫn chính xác bài viết.
                    </p>
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1">TL;DR / Tóm tắt nhanh</label>
                    <textarea
                        rows={3}
                        value={tldr}
                        onChange={(e) => setTldr(e.target.value)}
                        placeholder="Tóm tắt 2-3 ý chính..."
                        className="w-full rounded-lg border border-slate-200 p-3 text-sm"
                    />
                </div>

                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">Câu hỏi thường gặp (FAQ Schema)</label>
                        <button
                            type="button"
                            onClick={() => setFaqs((prev) => [...prev, { question: "", answer: "" }])}
                            className="inline-flex items-center gap-1 rounded-lg border px-3 py-1 text-xs font-medium hover:bg-slate-50"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Thêm FAQ
                        </button>
                    </div>
                    {faqs.map((faq, idx) => (
                        <div key={idx} className="space-y-2 rounded-lg border bg-slate-50 p-3">
                            <div className="flex gap-2">
                                <input
                                    value={faq.question}
                                    onChange={(e) =>
                                        setFaqs((prev) =>
                                            prev.map((x, i) => (i === idx ? { ...x, question: e.target.value } : x))
                                        )
                                    }
                                    placeholder="Câu hỏi..."
                                    className="h-9 flex-1 rounded-lg border bg-white px-3 text-sm"
                                />
                                <button
                                    type="button"
                                    onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                                    className="rounded p-2 text-red-600 hover:bg-red-50"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                            <textarea
                                rows={2}
                                value={faq.answer}
                                onChange={(e) =>
                                    setFaqs((prev) =>
                                        prev.map((x, i) => (i === idx ? { ...x, answer: e.target.value } : x))
                                    )
                                }
                                placeholder="Câu trả lời..."
                                className="w-full rounded-lg border bg-white p-2.5 text-sm"
                            />
                        </div>
                    ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-medium mb-1">Meta Title (tùy chọn)</label>
                        <input
                            value={metaTitle}
                            onChange={(e) => setMetaTitle(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Canonical URL (tùy chọn)</label>
                        <input
                            value={canonicalUrl}
                            onChange={(e) => setCanonicalUrl(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                        />
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="block text-sm font-medium mb-1">Meta Description</label>
                        <textarea
                            rows={2}
                            value={metaDescription}
                            onChange={(e) => setMetaDescription(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">SEO Keywords (phân cách dấu phẩy)</label>
                        <textarea
                            rows={2}
                            value={metaKeywords}
                            onChange={(e) => setMetaKeywords(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
                        />
                    </div>
                </div>

                <div className="flex justify-end gap-3 border-t pt-4">
                    <a
                        href="/nimda/post"
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50"
                    >
                        Hủy
                    </a>
                    <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {mode === "edit" ? "Cập nhật bài viết" : "Lưu bài viết"}
                    </button>
                </div>
            </div>

            <AssetPickerModal
                open={assetModalOpen}
                onClose={() => setAssetModalOpen(false)}
                onSelect={(url) => {
                    setThumbnailFile(null)
                    setThumbnailUrl(url)
                    setPreviewUrl(url)
                }}
            />

            {revisionsOpen && postId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
                        <div className="flex items-center justify-between border-b px-5 py-4">
                            <h3 className="font-bold">Lịch sử chỉnh sửa (Revisions)</h3>
                            <button type="button" onClick={() => setRevisionsOpen(false)}>
                                <X className="h-5 w-5 text-slate-500" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto divide-y p-5">
                            {revisions.length === 0 ? (
                                <p className="py-8 text-center text-sm text-slate-500">
                                    Chưa có lịch sử chỉnh sửa nào.
                                </p>
                            ) : (
                                revisions.map((rev) => (
                                    <div key={rev.id} className="flex items-center justify-between gap-4 py-3">
                                        <div className="min-w-0">
                                            <div className="truncate font-medium text-sm">{rev.title}</div>
                                            <div className="text-xs text-slate-500">
                                                Sửa bởi {rev.editedBy} •{" "}
                                                {new Date(rev.createdAt).toLocaleString("vi-VN")}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                if (!window.confirm("Khôi phục phiên bản này?")) return
                                                const r = await fetch(
                                                    `/api/nimda/post/${postId}/revisions/${rev.id}/restore`,
                                                    { method: "POST" }
                                                )
                                                if (r.ok) window.location.reload()
                                            }}
                                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            Khôi phục
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}
        </form>
    )
}
