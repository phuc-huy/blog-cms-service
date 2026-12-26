import { useEffect, useState } from "react"
import { Check, Mail, MessageSquare, ShieldAlert, Trash2 } from "lucide-react"

interface CommentItem {
    id: string
    postTitle: string | null
    postSlug: string | null
    authorName: string
    authorEmail: string
    content: string
    status: "pending" | "approved" | "spam"
    createdAt: string
}

interface SubscriberItem {
    id: string
    projectName: string | null
    email: string
    name: string
    createdAt: string
}

export default function CommunityManagerClient() {
    const [tab, setTab] = useState<"comments" | "subscribers">("comments")
    const [comments, setComments] = useState<CommentItem[]>([])
    const [subscribers, setSubscribers] = useState<SubscriberItem[]>([])
    const [statusFilter, setStatusFilter] = useState("")

    const fetchData = async () => {
        const [cRes, sRes] = await Promise.all([
            fetch(`/api/nimda/comments${statusFilter ? `?status=${statusFilter}` : ""}`),
            fetch("/api/nimda/subscribers")
        ])
        if (cRes.ok) setComments((await cRes.json()).data || [])
        if (sRes.ok) setSubscribers((await sRes.json()).data || [])
    }

    useEffect(() => {
        fetchData()
    }, [statusFilter])

    const setCommentStatus = async (id: string, status: "approved" | "spam") => {
        await fetch(`/api/nimda/comments/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status })
        })
        fetchData()
    }

    const deleteComment = async (id: string) => {
        await fetch(`/api/nimda/comments/${id}`, { method: "DELETE" })
        fetchData()
    }

    return (
        <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold">Bình luận &amp; Newsletter Subscribers</h1>
                    <p className="text-sm text-slate-500">
                        Duyệt bình luận của độc giả và quản lý danh sách email đăng ký nhận bài mới.
                    </p>
                </div>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => setTab("comments")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium ${
                            tab === "comments" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                        }`}
                    >
                        <MessageSquare className="h-4 w-4" />
                        Bình luận ({comments.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab("subscribers")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium ${
                            tab === "subscribers" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                        }`}
                    >
                        <Mail className="h-4 w-4" />
                        Subscribers ({subscribers.length})
                    </button>
                </div>
            </div>

            {tab === "comments" ? (
                <div className="space-y-4">
                    <div className="flex gap-2">
                        {[
                            { v: "", label: "Tất cả" },
                            { v: "pending", label: "Chờ duyệt" },
                            { v: "approved", label: "Đã duyệt" },
                            { v: "spam", label: "Spam" }
                        ].map((s) => (
                            <button
                                key={s.v}
                                type="button"
                                onClick={() => setStatusFilter(s.v)}
                                className={`rounded-full px-3 py-1 text-xs font-medium ${
                                    statusFilter === s.v
                                        ? "bg-blue-600 text-white"
                                        : "bg-slate-100 text-slate-600"
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>

                    {comments.length === 0 ? (
                        <div className="py-10 text-center text-sm text-slate-500">Chưa có bình luận nào.</div>
                    ) : (
                        <div className="divide-y rounded-lg border">
                            {comments.map((c) => (
                                <div key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                            <strong className="text-sm text-slate-900">{c.authorName}</strong>
                                            {c.authorEmail && <span className="text-slate-400">({c.authorEmail})</span>}
                                            <span
                                                className={`rounded-full px-2 py-0.5 font-medium ${
                                                    c.status === "approved"
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : c.status === "spam"
                                                          ? "bg-red-50 text-red-700"
                                                          : "bg-amber-50 text-amber-700"
                                                }`}
                                            >
                                                {c.status}
                                            </span>
                                            <span className="text-slate-400">
                                                • {new Date(c.createdAt).toLocaleString("vi-VN")}
                                            </span>
                                        </div>
                                        {c.postTitle && (
                                            <div className="text-xs text-blue-600">Bài viết: {c.postTitle}</div>
                                        )}
                                        <p className="text-sm text-slate-700 whitespace-pre-line">{c.content}</p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                        {c.status !== "approved" && (
                                            <button
                                                type="button"
                                                onClick={() => setCommentStatus(c.id, "approved")}
                                                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                                            >
                                                <Check className="h-3.5 w-3.5" /> Duyệt
                                            </button>
                                        )}
                                        {c.status !== "spam" && (
                                            <button
                                                type="button"
                                                onClick={() => setCommentStatus(c.id, "spam")}
                                                className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                            >
                                                <ShieldAlert className="h-3.5 w-3.5" /> Spam
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => deleteComment(c.id)}
                                            className="rounded p-1.5 text-red-600 hover:bg-red-50"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                <table className="w-full text-left text-sm">
                    <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                            <th className="px-3 py-3">Email</th>
                            <th className="px-3 py-3">Dự án</th>
                            <th className="px-3 py-3">Ngày đăng ký</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {subscribers.length === 0 ? (
                            <tr>
                                <td colSpan={3} className="py-8 text-center text-slate-500">
                                    Chưa có người đăng ký nào.
                                </td>
                            </tr>
                        ) : (
                            subscribers.map((s) => (
                                <tr key={s.id}>
                                    <td className="px-3 py-3 font-medium">{s.email}</td>
                                    <td className="px-3 py-3">{s.projectName || "—"}</td>
                                    <td className="px-3 py-3 text-xs text-slate-500">
                                        {new Date(s.createdAt).toLocaleString("vi-VN")}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            )}
        </div>
    )
}
