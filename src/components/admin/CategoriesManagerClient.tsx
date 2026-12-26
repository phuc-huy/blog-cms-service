import React, { useEffect, useState } from "react"
import { Pencil, Plus, Trash2, X } from "lucide-react"

interface CatItem {
    id: string
    name: string
    slug: string
    description: string
}

export default function CategoriesManagerClient() {
    const [categories, setCategories] = useState<CatItem[]>([])
    const [isOpen, setIsOpen] = useState(false)
    const [editing, setEditing] = useState<CatItem | null>(null)
    const [name, setName] = useState("")
    const [description, setDescription] = useState("")

    const fetchCategories = async () => {
        const res = await fetch("/api/nimda/category")
        if (res.ok) setCategories(await res.json())
    }

    useEffect(() => {
        fetchCategories()
    }, [])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const url = editing ? `/api/nimda/category/${editing.id}` : "/api/nimda/category"
        const method = editing ? "PUT" : "POST"
        const res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, description })
        })
        if (res.ok) {
            setIsOpen(false)
            setEditing(null)
            setName("")
            setDescription("")
            fetchCategories()
        }
    }

    const handleDelete = async (cat: CatItem) => {
        if (!window.confirm(`Xóa danh mục "${cat.name}"?`)) return
        const res = await fetch(`/api/nimda/category/${cat.id}`, { method: "DELETE" })
        if (res.ok) fetchCategories()
    }

    return (
        <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold">Quản lý Danh mục</h1>
                <button
                    type="button"
                    onClick={() => {
                        setEditing(null)
                        setName("")
                        setDescription("")
                        setIsOpen(true)
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                    <Plus className="h-4 w-4" />
                    Thêm Danh mục
                </button>
            </div>

            {isOpen && (
                <form onSubmit={handleSubmit} className="rounded-lg border bg-slate-50 p-4 space-y-3">
                    <div className="flex justify-between items-center">
                        <h3 className="font-semibold">{editing ? "Sửa Danh mục" : "Thêm Danh mục"}</h3>
                        <button type="button" onClick={() => setIsOpen(false)}>
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Tên danh mục *"
                        required
                        className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                    />
                    <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Mô tả..."
                        className="w-full rounded-lg border bg-white p-2.5 text-sm"
                    />
                    <div className="flex justify-end gap-2">
                        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm text-white">
                            Lưu
                        </button>
                    </div>
                </form>
            )}

            <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                        <th className="px-3 py-3">Tên</th>
                        <th className="px-3 py-3">Slug</th>
                        <th className="px-3 py-3">Mô tả</th>
                        <th className="px-3 py-3 text-right">Thao tác</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {categories.map((c) => (
                        <tr key={c.id}>
                            <td className="px-3 py-3 font-medium">{c.name}</td>
                            <td className="px-3 py-3">
                                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{c.slug}</code>
                            </td>
                            <td className="px-3 py-3 text-slate-500">{c.description || "—"}</td>
                            <td className="px-3 py-3 text-right space-x-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditing(c)
                                        setName(c.name)
                                        setDescription(c.description)
                                        setIsOpen(true)
                                    }}
                                    className="inline-flex p-1.5 hover:bg-slate-100 rounded"
                                >
                                    <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(c)}
                                    className="inline-flex p-1.5 text-red-600 hover:bg-red-50 rounded"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}
