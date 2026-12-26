import { useEffect, useState } from "react"
import { ArrowRight, ExternalLink, Plus, Trash2 } from "lucide-react"

interface ProjectItem {
    id: string
    name: string
    key: string
}

interface RedirectItem {
    id: string
    projectId: string | null
    fromPath: string
    toUrl: string
    statusCode: number
    hits: number
    isActive: boolean
    createdAt: string
}

export default function RedirectsManagerClient() {
    const [items, setItems] = useState<RedirectItem[]>([])
    const [projects, setProjects] = useState<ProjectItem[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [submitting, setSubmitting] = useState(false)

    const [projectId, setProjectId] = useState("")
    const [fromPath, setFromPath] = useState("")
    const [toUrl, setToUrl] = useState("")
    const [statusCode, setStatusCode] = useState<301 | 302>(301)

    const loadData = async () => {
        setLoading(true)
        try {
            const [rRes, pRes] = await Promise.all([
                fetch("/api/nimda/redirects"),
                fetch("/api/nimda/domain")
            ])
            const rData = await rRes.json()
            const pData = await pRes.json()
            setItems(rData.data || [])
            setProjects(Array.isArray(pData) ? pData : [])
        } catch {
            setError("Không tải được danh sách redirects.")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadData()
    }, [])

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault()
        setError("")
        setSubmitting(true)
        try {
            const res = await fetch("/api/nimda/redirects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    projectId: projectId || null,
                    fromPath,
                    toUrl,
                    statusCode
                })
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) {
                setError(data.message || "Không thể tạo redirect.")
            } else {
                setFromPath("")
                setToUrl("")
                await loadData()
            }
        } finally {
            setSubmitting(false)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm("Xóa rule chuyển hướng này?")) return
        await fetch(`/api/nimda/redirects/${id}`, { method: "DELETE" })
        setItems((prev) => prev.filter((item) => item.id !== id))
    }

    const projectMap = new Map(projects.map((p) => [p.id, p.name]))

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Quản lý Redirects 301 / 302
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                    Tạo chuyển hướng thủ công cho đường dẫn cũ, chiến dịch marketing hoặc URL thay đổi ngoài bài viết.
                </p>
            </div>

            <form
                onSubmit={handleCreate}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
                <div className="text-sm font-semibold text-slate-800">Thêm chuyển hướng mới</div>
                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {error}
                    </div>
                )}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                    <div className="md:col-span-3">
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Dự án áp dụng
                        </label>
                        <select
                            value={projectId}
                            onChange={(e) => setProjectId(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                            <option value="">Toàn hệ thống (Tất cả dự án)</option>
                            {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.name} ({p.key})
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="md:col-span-3">
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Đường dẫn nguồn (From Path)
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="/blog/khuyen-mai hoặc khuyen-mai"
                            value={fromPath}
                            onChange={(e) => setFromPath(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        />
                    </div>
                    <div className="md:col-span-4">
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Đích chuyển hướng (To URL / Path)
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="/blog/bang-gia-2026 hoặc https://..."
                            value={toUrl}
                            onChange={(e) => setToUrl(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                            Mã HTTP
                        </label>
                        <select
                            value={statusCode}
                            onChange={(e) => setStatusCode(Number(e.target.value) === 302 ? 302 : 301)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                            <option value={301}>301 (Vĩnh viễn)</option>
                            <option value={302}>302 (Tạm thời)</option>
                        </select>
                    </div>
                </div>
                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" />
                        {submitting ? "Đang lưu..." : "Tạo Redirect"}
                    </button>
                </div>
            </form>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                            <tr>
                                <th className="px-4 py-3">Nguồn → Đích</th>
                                <th className="px-4 py-3">Phạm vi</th>
                                <th className="px-4 py-3">Mã</th>
                                <th className="px-4 py-3 text-right">Lượt truy cập</th>
                                <th className="px-4 py-3 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                        Đang tải...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                        Chưa có rule chuyển hướng thủ công nào.
                                    </td>
                                </tr>
                            ) : (
                                items.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70">
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                                                <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-800">
                                                    {item.fromPath}
                                                </span>
                                                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                                                <a
                                                    href={item.toUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                                                >
                                                    {item.toUrl}
                                                    <ExternalLink className="h-3 w-3" />
                                                </a>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-600">
                                            {item.projectId
                                                ? projectMap.get(item.projectId) || item.projectId
                                                : "Toàn hệ thống"}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                                                    item.statusCode === 301
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : "bg-amber-50 text-amber-700"
                                                }`}
                                            >
                                                {item.statusCode}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-700">
                                            {item.hits.toLocaleString("vi-VN")}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item.id)}
                                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                                Xóa
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
