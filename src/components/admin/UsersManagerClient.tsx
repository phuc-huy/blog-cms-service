import { useEffect, useState, type FormEvent } from "react"
import { Image as ImageIcon, Pencil, Plus, Shield, Trash2, UserCheck, X } from "lucide-react"
import AssetPickerModal from "./AssetPickerModal"

interface UserItem {
    id: string
    username: string
    displayName: string
    avatarUrl: string
    bio: string
    role: "admin" | "editor" | "author"
    isActive: boolean
    createdAt: string
}

export default function UsersManagerClient() {
    const [users, setUsers] = useState<UserItem[]>([])
    const [isOpen, setIsOpen] = useState(false)
    const [editing, setEditing] = useState<UserItem | null>(null)
    const [username, setUsername] = useState("")
    const [password, setPassword] = useState("")
    const [displayName, setDisplayName] = useState("")
    const [avatarUrl, setAvatarUrl] = useState("")
    const [bio, setBio] = useState("")
    const [role, setRole] = useState<"admin" | "editor" | "author">("author")
    const [error, setError] = useState<string | null>(null)
    const [assetModalOpen, setAssetModalOpen] = useState(false)

    const fetchUsers = async () => {
        const res = await fetch("/api/nimda/users")
        if (res.ok) {
            const j = await res.json()
            setUsers(j.data || [])
        }
    }

    useEffect(() => {
        fetchUsers()
    }, [])

    const resetForm = () => {
        setEditing(null)
        setUsername("")
        setPassword("")
        setDisplayName("")
        setAvatarUrl("")
        setBio("")
        setRole("author")
        setError(null)
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setError(null)

        if (editing) {
            const res = await fetch(`/api/nimda/users/${editing.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    displayName,
                    avatarUrl,
                    bio,
                    role,
                    ...(password ? { password } : {})
                })
            })
            if (!res.ok) {
                setError("Không thể cập nhật tài khoản")
                return
            }
        } else {
            const res = await fetch("/api/nimda/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password, displayName, avatarUrl, bio, role })
            })
            if (!res.ok) {
                const j = await res.json().catch(() => ({}))
                setError(j.message || "Không thể tạo tài khoản")
                return
            }
        }

        setIsOpen(false)
        resetForm()
        fetchUsers()
    }

    const handleDelete = async (u: UserItem) => {
        if (!window.confirm(`Xóa tài khoản "${u.username}"?`)) return
        await fetch(`/api/nimda/users/${u.id}`, { method: "DELETE" })
        fetchUsers()
    }

    return (
        <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="flex items-center gap-2 text-xl font-bold">
                        <Shield className="h-5 w-5 text-blue-600" />
                        Quản lý Tài khoản, Tác giả &amp; Phân quyền (RBAC)
                    </h1>
                    <p className="text-sm text-slate-500">
                        Cấu hình Avatar, Bio tác giả (hiển thị cuối bài viết) và vai trò <strong>Admin / Editor / Author</strong>.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        resetForm()
                        setIsOpen(true)
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                    <Plus className="h-4 w-4" />
                    Thêm tài khoản
                </button>
            </div>

            {isOpen && (
                <form onSubmit={handleSubmit} className="rounded-lg border bg-slate-50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-sm">
                            {editing ? `Sửa hồ sơ: ${editing.username}` : "Tạo tài khoản / tác giả mới"}
                        </h3>
                        <button type="button" onClick={() => setIsOpen(false)}>
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    {error && <div className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</div>}
                    <div className="grid gap-3 sm:grid-cols-4">
                        <input
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Username *"
                            required
                            disabled={!!editing}
                            className="h-9 rounded-lg border bg-white px-3 text-sm disabled:bg-slate-100"
                        />
                        <input
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            type="password"
                            placeholder={editing ? "Mật khẩu mới (để trống nếu giữ)" : "Mật khẩu *"}
                            required={!editing}
                            className="h-9 rounded-lg border bg-white px-3 text-sm"
                        />
                        <input
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Tên hiển thị (Author Name)"
                            className="h-9 rounded-lg border bg-white px-3 text-sm"
                        />
                        <select
                            value={role}
                            onChange={(e) => setRole(e.target.value as any)}
                            className="h-9 rounded-lg border bg-white px-3 text-sm"
                        >
                            <option value="author">Author</option>
                            <option value="editor">Editor</option>
                            <option value="admin">Admin</option>
                        </select>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                            <textarea
                                rows={2}
                                value={bio}
                                onChange={(e) => setBio(e.target.value)}
                                placeholder="Giới thiệu ngắn về tác giả (Bio)..."
                                className="w-full rounded-lg border bg-white p-2.5 text-sm"
                            />
                        </div>
                        <div className="flex items-center gap-3">
                            {avatarUrl && (
                                <img
                                    src={avatarUrl}
                                    alt="Avatar"
                                    className="h-10 w-10 rounded-full border object-cover"
                                />
                            )}
                            <button
                                type="button"
                                onClick={() => setAssetModalOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50"
                            >
                                <ImageIcon className="h-4 w-4" />
                                Chọn Avatar
                            </button>
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm text-white">
                            {editing ? "Cập nhật" : "Tạo tài khoản"}
                        </button>
                    </div>
                </form>
            )}

            <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                        <th className="px-3 py-3">Tác giả / Tài khoản</th>
                        <th className="px-3 py-3">Bio</th>
                        <th className="px-3 py-3">Vai trò</th>
                        <th className="px-3 py-3 text-right">Thao tác</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {users.length === 0 ? (
                        <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-500">
                                Chưa có tài khoản phụ nào (hiện đang dùng Super Admin từ .env).
                            </td>
                        </tr>
                    ) : (
                        users.map((u) => (
                            <tr key={u.id}>
                                <td className="px-3 py-3 font-medium">
                                    <div className="flex items-center gap-2.5">
                                        {u.avatarUrl ? (
                                            <img
                                                src={u.avatarUrl}
                                                alt={u.displayName}
                                                className="h-8 w-8 rounded-full border object-cover"
                                            />
                                        ) : (
                                            <UserCheck className="h-5 w-5 text-slate-400" />
                                        )}
                                        <div>
                                            <div>{u.displayName}</div>
                                            <div className="text-xs text-slate-400">@{u.username}</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-3 py-3 text-xs text-slate-600 max-w-xs truncate">
                                    {u.bio || "—"}
                                </td>
                                <td className="px-3 py-3 capitalize text-xs font-medium">{u.role}</td>
                                <td className="px-3 py-3 text-right space-x-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditing(u)
                                            setUsername(u.username)
                                            setPassword("")
                                            setDisplayName(u.displayName)
                                            setAvatarUrl(u.avatarUrl || "")
                                            setBio(u.bio || "")
                                            setRole(u.role)
                                            setIsOpen(true)
                                        }}
                                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(u)}
                                        className="rounded p-1.5 text-red-600 hover:bg-red-50"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>

            <AssetPickerModal
                open={assetModalOpen}
                onClose={() => setAssetModalOpen(false)}
                onSelect={(url) => setAvatarUrl(url)}
            />
        </div>
    )
}
