import React, { useCallback, useEffect, useState } from "react"
import { Check, FileText, Loader2, Search, Upload, X } from "lucide-react"

interface AssetItem {
    id: string
    filename: string
    originalName: string
    url: string
    mimeType: string
    size: number
}

interface AssetPickerModalProps {
    open: boolean
    onClose: () => void
    onSelect: (url: string) => void
    onlyImages?: boolean
}

export default function AssetPickerModal({
    open,
    onClose,
    onSelect,
    onlyImages = true
}: AssetPickerModalProps) {
    const [assets, setAssets] = useState<AssetItem[]>([])
    const [loading, setLoading] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [search, setSearch] = useState("")

    const fetchAssets = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams({ limit: "36" })
            if (onlyImages) params.set("kind", "image")
            if (search) params.set("search", search)
            const res = await fetch(`/api/nimda/assets?${params.toString()}`)
            if (res.ok) {
                const json = await res.json()
                setAssets(json.data || [])
            }
        } finally {
            setLoading(false)
        }
    }, [onlyImages, search])

    useEffect(() => {
        if (open) fetchAssets()
    }, [open, fetchAssets])

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files
        if (!files || files.length === 0) return
        setUploading(true)
        try {
            const fd = new FormData()
            Array.from(files).forEach((f) => fd.append("files", f))
            const res = await fetch("/api/nimda/upload", { method: "POST", body: fd })
            if (res.ok) await fetchAssets()
        } finally {
            setUploading(false)
            e.target.value = ""
        }
    }

    if (!open) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
                <div className="flex items-center justify-between border-b px-5 py-4">
                    <h3 className="text-lg font-bold">Chọn từ Thư viện Assets</h3>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-slate-50 px-5 py-3">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Tìm asset..."
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
                        />
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        <span>{uploading ? "Đang tải lên..." : "Upload mới"}</span>
                        <input
                            type="file"
                            multiple
                            accept={onlyImages ? "image/*" : "*"}
                            onChange={handleUpload}
                            className="hidden"
                            disabled={uploading}
                        />
                    </label>
                </div>

                <div className="flex-1 overflow-y-auto p-5">
                    {loading ? (
                        <div className="py-12 text-center text-sm text-slate-500">Đang tải thư viện...</div>
                    ) : assets.length === 0 ? (
                        <div className="py-12 text-center text-sm text-slate-500">
                            Chưa có asset nào. Hãy upload file mới!
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                            {assets.map((asset) => {
                                const isImage = asset.mimeType?.startsWith("image/")
                                return (
                                    <button
                                        key={asset.id}
                                        type="button"
                                        onClick={() => {
                                            onSelect(asset.url)
                                            onClose()
                                        }}
                                        className="group relative flex flex-col overflow-hidden rounded-lg border text-left hover:border-blue-500 hover:ring-2 hover:ring-blue-200 transition-all"
                                    >
                                        <div className="aspect-video w-full bg-slate-100 flex items-center justify-center overflow-hidden">
                                            {isImage ? (
                                                <img
                                                    src={asset.url}
                                                    alt={asset.originalName}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <FileText className="h-8 w-8 text-slate-400" />
                                            )}
                                        </div>
                                        <div className="p-2">
                                            <div className="truncate text-xs font-medium">{asset.originalName}</div>
                                            <div className="text-[11px] text-slate-500">
                                                {(asset.size / 1024).toFixed(1)} KB
                                            </div>
                                        </div>
                                        <span className="absolute right-2 top-2 hidden rounded-full bg-blue-600 p-1 text-white group-hover:flex">
                                            <Check className="h-3 w-3" />
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
