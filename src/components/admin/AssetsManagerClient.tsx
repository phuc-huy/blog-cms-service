import React, { useCallback, useEffect, useState } from "react"
import { Check, Copy, FileText, Loader2, Search, Trash2, Upload } from "lucide-react"

interface AssetItem {
    id: string
    filename: string
    originalName: string
    url: string
    mimeType: string
    size: number
    width?: number | null
    height?: number | null
}

interface ProjectOpt {
    id: string
    name: string
}

export default function AssetsManagerClient() {
    const [assets, setAssets] = useState<AssetItem[]>([])
    const [projects, setProjects] = useState<ProjectOpt[]>([])
    const [loading, setLoading] = useState(true)
    const [uploading, setUploading] = useState(false)
    const [search, setSearch] = useState("")
    const [kind, setKind] = useState("all")
    const [projectFilter, setProjectFilter] = useState("")
    const [uploadProjectId, setUploadProjectId] = useState("")
    const [copiedId, setCopiedId] = useState<string | null>(null)

    useEffect(() => {
        fetch("/api/nimda/domain")
            .then((r) => (r.ok ? r.json() : []))
            .then((d) => setProjects(d))
            .catch(() => {})
    }, [])

    const fetchAssets = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams({ limit: "48" })
            if (search) params.set("search", search)
            if (kind !== "all") params.set("kind", kind)
            if (projectFilter) params.set("project_id", projectFilter)
            const res = await fetch(`/api/nimda/assets?${params.toString()}`)
            if (res.ok) {
                const json = await res.json()
                setAssets(json.data || [])
            }
        } finally {
            setLoading(false)
        }
    }, [search, kind, projectFilter])

    useEffect(() => {
        const t = setTimeout(fetchAssets, 200)
        return () => clearTimeout(t)
    }, [fetchAssets])

    const handleUpload = async (files: FileList | null) => {
        if (!files || files.length === 0) return
        setUploading(true)
        try {
            const fd = new FormData()
            Array.from(files).forEach((f) => fd.append("files", f))
            if (uploadProjectId) fd.append("project_id", uploadProjectId)
            const res = await fetch("/api/nimda/upload", { method: "POST", body: fd })
            if (res.ok) await fetchAssets()
        } finally {
            setUploading(false)
        }
    }

    const handleDelete = async (asset: AssetItem) => {
        if (!window.confirm(`Xóa "${asset.originalName}"?`)) return
        const res = await fetch(`/api/nimda/assets/${asset.id}`, { method: "DELETE" })
        if (res.ok) setAssets((prev) => prev.filter((a) => a.id !== asset.id))
    }

    const copyUrl = (asset: AssetItem) => {
        const full = `${window.location.origin}${asset.url}`
        navigator.clipboard.writeText(full)
        setCopiedId(asset.id)
        setTimeout(() => setCopiedId(null), 1500)
    }

    return (
        <div className="rounded-xl border bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-xl font-bold">Thư viện Assets & Media</h1>
                    <p className="text-sm text-slate-500">
                        Upload nhiều file cùng lúc (ảnh tự động tối ưu WebP bằng Sharp).
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={uploadProjectId}
                        onChange={(e) => setUploadProjectId(e.target.value)}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                        <option value="">Dùng chung (All)</option>
                        {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        <span>{uploading ? "Đang upload..." : "Upload Assets"}</span>
                        <input
                            type="file"
                            multiple
                            onChange={(e) => handleUpload(e.target.files)}
                            className="hidden"
                            disabled={uploading}
                        />
                    </label>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Tìm theo tên file..."
                        className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm"
                    />
                </div>
                <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                    <option value="all">Tất cả loại file</option>
                    <option value="image">Chỉ hình ảnh</option>
                    <option value="document">Tài liệu / Khác</option>
                </select>
                <select
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                    <option value="">Tất cả dự án</option>
                    {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.name}
                        </option>
                    ))}
                </select>
            </div>

            {loading ? (
                <div className="py-12 text-center text-sm text-slate-500">Đang tải...</div>
            ) : assets.length === 0 ? (
                <div className="rounded-lg border border-dashed py-16 text-center text-slate-500">
                    Chưa có asset nào.
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {assets.map((asset) => {
                        const isImage = asset.mimeType?.startsWith("image/")
                        return (
                            <div key={asset.id} className="flex flex-col overflow-hidden rounded-lg border">
                                <div className="aspect-video w-full bg-slate-100 flex items-center justify-center overflow-hidden">
                                    {isImage ? (
                                        <img src={asset.url} alt={asset.originalName} className="h-full w-full object-cover" />
                                    ) : (
                                        <FileText className="h-10 w-10 text-slate-400" />
                                    )}
                                </div>
                                <div className="flex-1 p-3 space-y-1">
                                    <div className="truncate text-sm font-medium" title={asset.originalName}>
                                        {asset.originalName}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        {(asset.size / 1024).toFixed(1)} KB
                                        {asset.width && asset.height ? ` • ${asset.width}×${asset.height}` : ""}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between border-t bg-slate-50 px-3 py-2">
                                    <button
                                        type="button"
                                        onClick={() => copyUrl(asset)}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-blue-600"
                                    >
                                        {copiedId === asset.id ? (
                                            <>
                                                <Check className="h-3.5 w-3.5 text-emerald-600" /> Đã chép
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="h-3.5 w-3.5" /> Copy URL
                                            </>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(asset)}
                                        className="rounded p-1 text-red-600 hover:bg-red-50"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
