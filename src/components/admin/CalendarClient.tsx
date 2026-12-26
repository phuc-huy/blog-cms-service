import { useCallback, useEffect, useMemo, useState } from "react"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Eye, Plus } from "lucide-react"
import { POST_TYPE_META } from "@/lib/config"

interface ProjectOpt {
    id: string
    name: string
    key: string
    color: string
}

interface CalendarPost {
    id: string
    title: string
    slug: string
    type: string
    status: "draft" | "published"
    views: number
    scheduledAt: string | null
    publishedAt: string | null
    createdAt: string
    projects: ProjectOpt[]
}

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]

function toDateKey(d: Date): string {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${y}-${m}-${day}`
}

export default function CalendarClient() {
    const today = new Date()
    const [year, setYear] = useState(today.getFullYear())
    const [month, setMonth] = useState(today.getMonth()) // 0-indexed
    const [posts, setPosts] = useState<CalendarPost[]>([])
    const [projects, setProjects] = useState<ProjectOpt[]>([])
    const [domainFilter, setDomainFilter] = useState("")
    const [typeFilter, setTypeFilter] = useState("")
    const [showDrafts, setShowDrafts] = useState(true)
    const [loading, setLoading] = useState(true)

    const fetchCalendar = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (domainFilter) params.set("domain_id", domainFilter)
            if (typeFilter) params.set("type", typeFilter)
            const res = await fetch(`/api/nimda/calendar?${params.toString()}`)
            if (res.ok) {
                const json = await res.json()
                setPosts(json.posts || [])
                setProjects(json.projects || [])
            }
        } finally {
            setLoading(false)
        }
    }, [domainFilter, typeFilter])

    useEffect(() => {
        fetchCalendar()
    }, [fetchCalendar])

    const postsByDay = useMemo(() => {
        const map = new Map<string, (CalendarPost & { kind: "published" | "scheduled" | "draft" })[]>()
        for (const p of posts) {
            let dateStr: string | null = null
            let kind: "published" | "scheduled" | "draft" = "draft"

            if (p.status === "published") {
                dateStr = p.publishedAt || p.createdAt
                kind = "published"
            } else if (p.scheduledAt) {
                dateStr = p.scheduledAt
                kind = "scheduled"
            } else if (showDrafts) {
                dateStr = p.createdAt
                kind = "draft"
            }

            if (!dateStr) continue
            const d = new Date(dateStr)
            if (Number.isNaN(d.getTime())) continue
            const key = toDateKey(d)
            const list = map.get(key) || []
            list.push({ ...p, kind })
            map.set(key, list)
        }
        return map
    }, [posts, showDrafts])

    // Build 6-week (or 5-week) Monday-first grid
    const calendarCells = useMemo(() => {
        const firstDayOfMonth = new Date(year, month, 1)
        const lastDayOfMonth = new Date(year, month + 1, 0)
        // JS getDay(): 0=Sun..6=Sat -> Monday=0..Sunday=6
        const startOffset = (firstDayOfMonth.getDay() + 6) % 7
        const totalDays = lastDayOfMonth.getDate()
        const totalCells = Math.ceil((startOffset + totalDays) / 7) * 7

        const cells: { date: Date; inMonth: boolean; dateKey: string }[] = []
        for (let i = 0; i < totalCells; i++) {
            const d = new Date(year, month, 1 - startOffset + i)
            cells.push({
                date: d,
                inMonth: d.getMonth() === month,
                dateKey: toDateKey(d)
            })
        }
        return cells
    }, [year, month])

    const goPrevMonth = () => {
        if (month === 0) {
            setYear((y) => y - 1)
            setMonth(11)
        } else {
            setMonth((m) => m - 1)
        }
    }

    const goNextMonth = () => {
        if (month === 11) {
            setYear((y) => y + 1)
            setMonth(0)
        } else {
            setMonth((m) => m + 1)
        }
    }

    const goToday = () => {
        setYear(today.getFullYear())
        setMonth(today.getMonth())
    }

    const todayKey = toDateKey(today)
    const monthLabel = new Date(year, month, 1).toLocaleDateString("vi-VN", {
        month: "long",
        year: "numeric"
    })

    return (
        <div className="space-y-5">
            {/* Header & Controls */}
            <div className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="flex items-center gap-2 text-xl font-bold">
                            <CalendarIcon className="h-5 w-5 text-blue-600" />
                            Lịch xuất bản nội dung (Content Calendar)
                        </h1>
                        <p className="text-sm text-slate-500">
                            Theo dõi bài đã đăng, bài hẹn giờ tự động đăng và bản nháp theo từng ngày.
                        </p>
                    </div>
                    <a
                        href="/nimda/post/create"
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        <Plus className="h-4 w-4" />
                        Lên lịch bài mới
                    </a>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={goPrevMonth}
                            className="rounded-lg border bg-white p-2 hover:bg-slate-50"
                            title="Tháng trước"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={goToday}
                            className="rounded-lg border bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
                        >
                            Hôm nay
                        </button>
                        <button
                            type="button"
                            onClick={goNextMonth}
                            className="rounded-lg border bg-white p-2 hover:bg-slate-50"
                            title="Tháng sau"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                        <span className="ml-2 text-base font-bold capitalize text-slate-900">
                            {monthLabel}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            value={domainFilter}
                            onChange={(e) => setDomainFilter(e.target.value)}
                            className="h-9 rounded-lg border bg-white px-3 text-sm"
                        >
                            <option value="">Tất cả dự án</option>
                            {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="h-9 rounded-lg border bg-white px-3 text-sm"
                        >
                            <option value="">Tất cả loại bài</option>
                            <option value="blog">Blog</option>
                            <option value="guide">Guide</option>
                            <option value="news">News</option>
                            <option value="docs">Docs</option>
                            <option value="changelog">Changelog</option>
                        </select>

                        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={showDrafts}
                                onChange={(e) => setShowDrafts(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300"
                            />
                            Hiện bản nháp
                        </label>
                    </div>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        Đã xuất bản
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                        Hẹn giờ xuất bản (Scheduled)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                        Bản nháp (Draft)
                    </span>
                </div>
            </div>

            {/* Calendar Grid */}
            <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
                <div className="grid grid-cols-7 border-b bg-slate-50 text-center text-xs font-semibold uppercase text-slate-500">
                    {WEEKDAYS.map((d) => (
                        <div key={d} className="py-2.5">
                            {d}
                        </div>
                    ))}
                </div>

                {loading ? (
                    <div className="py-20 text-center text-sm text-slate-500">Đang tải lịch...</div>
                ) : (
                    <div className="grid grid-cols-7 divide-x divide-y border-t-0">
                        {calendarCells.map((cell) => {
                            const items = postsByDay.get(cell.dateKey) || []
                            const isToday = cell.dateKey === todayKey
                            return (
                                <div
                                    key={cell.dateKey}
                                    className={`group min-h-[124px] p-2 flex flex-col gap-1.5 ${
                                        cell.inMonth ? "bg-white" : "bg-slate-50/70 text-slate-400"
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span
                                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                                                isToday
                                                    ? "bg-blue-600 text-white"
                                                    : cell.inMonth
                                                      ? "text-slate-700"
                                                      : "text-slate-400"
                                            }`}
                                        >
                                            {cell.date.getDate()}
                                        </span>
                                        <a
                                            href={`/nimda/post/create?scheduled=${cell.dateKey}`}
                                            title={`Lên lịch bài mới ngày ${cell.dateKey}`}
                                            className="hidden rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 group-hover:inline-flex"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                        </a>
                                    </div>

                                    <div className="space-y-1">
                                        {items.map((item) => {
                                            const typeMeta =
                                                POST_TYPE_META[item.type || "blog"] || POST_TYPE_META.blog
                                            const colorCls =
                                                item.kind === "published"
                                                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                                    : item.kind === "scheduled"
                                                      ? "border-blue-200 bg-blue-50 text-blue-900"
                                                      : "border-slate-200 bg-slate-100 text-slate-700"
                                            return (
                                                <a
                                                    key={item.id}
                                                    href={`/nimda/post/edit/${item.id}`}
                                                    className={`block rounded border px-1.5 py-1 text-[11px] leading-tight hover:opacity-85 transition-opacity ${colorCls}`}
                                                    title={`${item.title} (${typeMeta.label})`}
                                                >
                                                    <div className="flex items-center justify-between gap-1 font-medium">
                                                        <span className="truncate">{item.title}</span>
                                                    </div>
                                                    <div className="mt-0.5 flex items-center justify-between text-[10px] opacity-75">
                                                        <span>{typeMeta.label}</span>
                                                        {item.kind === "scheduled" && item.scheduledAt ? (
                                                            <span className="inline-flex items-center gap-0.5">
                                                                <Clock className="h-2.5 w-2.5" />
                                                                {new Date(item.scheduledAt).toLocaleTimeString(
                                                                    "vi-VN",
                                                                    { hour: "2-digit", minute: "2-digit" }
                                                                )}
                                                            </span>
                                                        ) : item.kind === "published" ? (
                                                            <span className="inline-flex items-center gap-0.5">
                                                                <Eye className="h-2.5 w-2.5" />
                                                                {item.views}
                                                            </span>
                                                        ) : (
                                                            <span>Nháp</span>
                                                        )}
                                                    </div>
                                                </a>
                                            )
                                        })}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}
