import { useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"

interface AuditLogItem {
    id: string
    actorUsername: string
    actorRole: string
    action: string
    entityType: string
    entityId: string
    summary: string
    createdAt: string
}

const ACTION_BADGES: Record<string, string> = {
    create: "bg-emerald-50 text-emerald-700 border-emerald-200",
    publish: "bg-blue-50 text-blue-700 border-blue-200",
    update: "bg-amber-50 text-amber-700 border-amber-200",
    delete: "bg-red-50 text-red-700 border-red-200",
    restore: "bg-indigo-50 text-indigo-700 border-indigo-200"
}

export default function AuditLogsClient() {
    const [logs, setLogs] = useState<AuditLogItem[]>([])
    const [loading, setLoading] = useState(true)
    const [entityFilter, setEntityFilter] = useState("all")

    const loadLogs = async () => {
        setLoading(true)
        try {
            const res = await fetch("/api/nimda/logs?limit=200")
            const data = await res.json()
            setLogs(data.data || [])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadLogs()
    }, [])

    const filtered =
        entityFilter === "all"
            ? logs
            : logs.filter((l) => l.entityType === entityFilter)

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Nhật ký hoạt động (Audit Log)
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Theo dõi chi tiết ai đã tạo, chỉnh sửa, xuất bản hoặc xóa nội dung trong hệ thống.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={entityFilter}
                        onChange={(e) => setEntityFilter(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                        <option value="all">Tất cả đối tượng</option>
                        <option value="post">Bài viết (Post)</option>
                        <option value="project">Dự án (Project)</option>
                        <option value="category">Danh mục (Category)</option>
                        <option value="redirect">Redirect 301/302</option>
                        <option value="comment">Bình luận</option>
                        <option value="user">Tài khoản</option>
                    </select>
                    <button
                        type="button"
                        onClick={loadLogs}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <RefreshCw className="h-4 w-4" />
                        Làm mới
                    </button>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                            <tr>
                                <th className="px-4 py-3">Thời gian</th>
                                <th className="px-4 py-3">Thành viên</th>
                                <th className="px-4 py-3">Hành động</th>
                                <th className="px-4 py-3">Đối tượng</th>
                                <th className="px-4 py-3">Chi tiết</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                        Đang tải nhật ký...
                                    </td>
                                </tr>
                            ) : filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                        Chưa có nhật ký hoạt động nào.
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((log) => {
                                    const badgeClass =
                                        ACTION_BADGES[log.action] ||
                                        "bg-slate-100 text-slate-700 border-slate-200"
                                    return (
                                        <tr key={log.id} className="hover:bg-slate-50/70">
                                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 tabular-nums">
                                                {new Date(log.createdAt).toLocaleString("vi-VN")}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3">
                                                <div className="font-semibold text-slate-800">
                                                    {log.actorUsername}
                                                </div>
                                                <div className="text-[11px] uppercase text-slate-400">
                                                    {log.actorRole}
                                                </div>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3">
                                                <span
                                                    className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                                                >
                                                    {log.action}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3 text-xs font-medium uppercase text-slate-500">
                                                {log.entityType}
                                            </td>
                                            <td className="px-4 py-3 text-sm text-slate-700">
                                                {log.summary}
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
