import React, { useEffect, useState } from "react"
import { Code2, ExternalLink, Eye, FileText, Image as ImageIcon, Palette, Pencil, Plus, Trash2, X } from "lucide-react"
import AssetPickerModal from "./AssetPickerModal"

interface NavMenuItem {
    label: string
    href: string
    isExternal?: boolean
}

interface FooterLinkItem {
    label: string
    href: string
}

interface PluginsConfig {
    gaId?: string
    gtmId?: string
    fbPixelId?: string
    clarityId?: string
    customHeadHtml?: string
    customBodyHtml?: string
}

interface DomainIconSet {
    ico: string
    png16: string
    png32: string
    appleTouch: string
    icon192: string
    icon512: string
    generatedAt: string
}

interface ThemeConfig {
    layout?: "grid" | "magazine" | "minimal"
    siteTitle?: string
    heroTitle?: string
    heroSubtitle?: string
    faviconUrl?: string
    icons?: DomainIconSet
    headerBg?: string
    headerText?: string
    navMenu?: NavMenuItem[]
    footerText?: string
    footerLinks?: FooterLinkItem[]
    customCss?: string
    webhookUrl?: string
    plugins?: PluginsConfig
}

interface ProjectItem {
    id: string
    name: string
    key: string
    link: string
    description: string
    logoUrl: string
    color: string
    mountHost: string
    basePath: string
    themeConfig: ThemeConfig
    postCount?: number
    totalViews?: number
}

interface ProjectFormState {
    name: string
    key: string
    link: string
    description: string
    logoUrl: string
    color: string
    mountHost: string
    basePath: string
    themeConfig: ThemeConfig
}

const emptyForm: ProjectFormState = {
    name: "",
    key: "",
    link: "",
    description: "",
    logoUrl: "",
    color: "#2563eb",
    mountHost: "",
    basePath: "/blog",
    themeConfig: {
        layout: "grid",
        siteTitle: "",
        heroTitle: "",
        heroSubtitle: "",
        faviconUrl: "",
        headerBg: "#ffffff",
        headerText: "#0f172a",
        navMenu: [],
        footerText: "",
        footerLinks: [],
        customCss: "",
        webhookUrl: "",
        plugins: {
            gaId: "",
            gtmId: "",
            fbPixelId: "",
            clarityId: "",
            customHeadHtml: "",
            customBodyHtml: ""
        }
    }
}

export default function ProjectsManagerClient() {
    const [projects, setProjects] = useState<ProjectItem[]>([])
    const [loading, setLoading] = useState(true)
    const [isOpen, setIsOpen] = useState(false)
    const [editing, setEditing] = useState<ProjectItem | null>(null)
    const [form, setForm] = useState<ProjectFormState>(emptyForm)
    const [formError, setFormError] = useState<string | null>(null)
    const [assetTarget, setAssetTarget] = useState<"logo" | "favicon" | null>(null)
    const [embedProject, setEmbedProject] = useState<ProjectItem | null>(null)

    const fetchProjects = async () => {
        setLoading(true)
        try {
            const res = await fetch("/api/nimda/domain")
            if (res.ok) setProjects(await res.json())
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchProjects()
    }, [])

    const updateTheme = (patch: Partial<ThemeConfig>) => {
        setForm((prev) => ({
            ...prev,
            themeConfig: { ...prev.themeConfig, ...patch }
        }))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setFormError(null)
        const url = editing ? `/api/nimda/domain/${editing.id}` : "/api/nimda/domain"
        const method = editing ? "PUT" : "POST"
        const res = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(form)
        })
        if (!res.ok) {
            const j = await res.json().catch(() => ({}))
            setFormError(j.message || "Lỗi lưu dự án")
            return
        }
        setIsOpen(false)
        setEditing(null)
        setForm(emptyForm)
        fetchProjects()
    }

    const handleDelete = async (proj: ProjectItem) => {
        if (!window.confirm(`Xóa dự án "${proj.name}"?`)) return
        const res = await fetch(`/api/nimda/domain/${proj.id}`, { method: "DELETE" })
        if (res.ok) fetchProjects()
    }

    const navMenu = form.themeConfig.navMenu || []
    const footerLinks = form.themeConfig.footerLinks || []

    return (
        <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold">Quản lý Dự án & Giao diện Blog</h1>
                    <p className="text-sm text-slate-500">
                        Cấu hình domain mount (<code>abc.com/blog</code> hoặc <code>blog.bccd.com</code>), logo, layout và menu giống website gốc.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setEditing(null)
                        setForm(emptyForm)
                        setFormError(null)
                        setIsOpen(true)
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                    <Plus className="h-4 w-4" />
                    Thêm Dự án
                </button>
            </div>

            {isOpen && (
                <form onSubmit={handleSubmit} className="rounded-xl border bg-slate-50 p-5 space-y-5">
                    <div className="flex items-center justify-between border-b pb-3">
                        <h3 className="font-bold text-base">
                            {editing ? `Cấu hình: ${editing.name}` : "Thêm Dự án mới"}
                        </h3>
                        <button type="button" onClick={() => setIsOpen(false)}>
                            <X className="h-5 w-5 text-slate-500" />
                        </button>
                    </div>
                    {formError && <div className="rounded bg-red-50 p-2 text-sm text-red-700">{formError}</div>}

                    {/* Core Info */}
                    <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                            <label className="block text-xs font-medium mb-1">Tên dự án *</label>
                            <input
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                placeholder="VD: ABC Corp"
                                required
                                className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium mb-1">Key *</label>
                            <input
                                value={form.key}
                                onChange={(e) => setForm({ ...form, key: e.target.value })}
                                placeholder="abc"
                                required
                                className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium mb-1">Website gốc *</label>
                            <input
                                value={form.link}
                                onChange={(e) => {
                                    const val = e.target.value
                                    setForm((prev) => {
                                        const next = { ...prev, link: val }
                                        try {
                                            const u = new URL(val.startsWith("http") ? val : `https://${val}`)
                                            const host = u.hostname.replace(/^www\./, "")
                                            const slug = host.split(".")[0] || ""
                                            if (!editing) {
                                                if (!prev.mountHost) next.mountHost = host
                                                if (!prev.key && slug) next.key = slug
                                                if (!prev.name && slug) {
                                                    next.name = slug.charAt(0).toUpperCase() + slug.slice(1)
                                                }
                                            }
                                        } catch {
                                            // ignore partial URL
                                        }
                                        return next
                                    })
                                }}
                                placeholder="https://usefulgo.com"
                                required
                                className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                            />
                        </div>
                    </div>

                    {/* Domain Mount */}
                    <div className="grid gap-4 sm:grid-cols-3 rounded-lg border bg-white p-4">
                        <div>
                            <label className="block text-xs font-medium mb-1">Domain chạy Blog (Mount Host)</label>
                            <input
                                value={form.mountHost}
                                onChange={(e) => setForm({ ...form, mountHost: e.target.value })}
                                placeholder="abc.com hoặc blog.bccd.com"
                                className="h-9 w-full rounded-lg border px-3 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium mb-1">Đường dẫn (Base Path)</label>
                            <select
                                value={form.basePath}
                                onChange={(e) => setForm({ ...form, basePath: e.target.value })}
                                className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                            >
                                <option value="/blog">/blog (Subpath: abc.com/blog)</option>
                                <option value="/">/ (Subdomain: blog.bccd.com)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium mb-1">Mô tả SEO</label>
                            <input
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                placeholder="Mô tả blog của dự án..."
                                className="h-9 w-full rounded-lg border px-3 text-sm"
                            />
                        </div>
                    </div>

                    {/* Theme & Branding */}
                    <div className="rounded-lg border bg-white p-4 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                            <Palette className="h-4 w-4 text-blue-600" />
                            Giao diện, Logo & Màu sắc
                        </div>

                        <div className="grid gap-4 sm:grid-cols-4">
                            <div>
                                <label className="block text-xs font-medium mb-1">Layout</label>
                                <select
                                    value={form.themeConfig.layout || "grid"}
                                    onChange={(e) =>
                                        updateTheme({ layout: e.target.value as ThemeConfig["layout"] })
                                    }
                                    className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                                >
                                    <option value="grid">Grid (3 cột chuẩn)</option>
                                    <option value="magazine">Magazine (Nổi bật + Grid)</option>
                                    <option value="minimal">Minimal (Danh sách gọn)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium mb-1">Màu chủ đạo</label>
                                <input
                                    type="color"
                                    value={form.color}
                                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                                    className="h-9 w-full rounded-lg border p-1"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium mb-1">Màu nền Header</label>
                                <input
                                    type="color"
                                    value={form.themeConfig.headerBg || "#ffffff"}
                                    onChange={(e) => updateTheme({ headerBg: e.target.value })}
                                    className="h-9 w-full rounded-lg border p-1"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium mb-1">Màu chữ Header</label>
                                <input
                                    type="color"
                                    value={form.themeConfig.headerText || "#0f172a"}
                                    onChange={(e) => updateTheme({ headerText: e.target.value })}
                                    className="h-9 w-full rounded-lg border p-1"
                                />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                                <label className="block text-xs font-medium mb-1">Tên hiển thị Blog</label>
                                <input
                                    value={form.themeConfig.siteTitle || ""}
                                    onChange={(e) => updateTheme({ siteTitle: e.target.value })}
                                    placeholder="Mặc định: <Tên dự án> Blog"
                                    className="h-9 w-full rounded-lg border px-3 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium mb-1">Tiêu đề Hero</label>
                                <input
                                    value={form.themeConfig.heroTitle || ""}
                                    onChange={(e) => updateTheme({ heroTitle: e.target.value })}
                                    placeholder="Tiêu đề banner đầu trang..."
                                    className="h-9 w-full rounded-lg border px-3 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium mb-1">Logo & Favicon (từ Assets)</label>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setAssetTarget("logo")}
                                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium hover:bg-slate-50"
                                    >
                                        <ImageIcon className="h-3.5 w-3.5" />
                                        {form.logoUrl ? "Đổi Logo" : "Chọn Logo"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAssetTarget("favicon")}
                                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium hover:bg-slate-50"
                                    >
                                        <ImageIcon className="h-3.5 w-3.5" />
                                        {form.themeConfig.faviconUrl ? "Đổi Favicon" : "Favicon"}
                                    </button>
                                </div>
                                {editing && (form.themeConfig.faviconUrl || form.logoUrl) && (
                                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                        <span>
                                            {form.themeConfig.icons?.ico
                                                ? "Đã tạo bộ .ico + PNG (16/32/180/192/512)"
                                                : "Chưa tạo bộ .ico + PNG đa kích thước"}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const sourceUrl = form.themeConfig.faviconUrl || form.logoUrl
                                                const res = await fetch(`/api/nimda/domain/${editing.id}/icons`, {
                                                    method: "POST",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify({ sourceUrl })
                                                })
                                                const data = await res.json().catch(() => ({}))
                                                if (!res.ok) {
                                                    alert(data.message || "Không thể tạo bộ icon")
                                                    return
                                                }
                                                updateTheme({ faviconUrl: sourceUrl, icons: data.icons })
                                                fetchProjects()
                                                alert("Đã tạo bộ icon (.ico + PNG) thành công!")
                                            }}
                                            className="shrink-0 font-semibold text-blue-600 hover:underline"
                                        >
                                            {form.themeConfig.icons?.ico ? "Tạo lại icon" : "Tạo bộ icon"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Menu Header Builder */}
                        <div className="space-y-2 border-t pt-3">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-700">
                                    Menu Header (giống website gốc)
                                </label>
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateTheme({
                                            navMenu: [...navMenu, { label: "", href: "", isExternal: false }]
                                        })
                                    }
                                    className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium hover:bg-slate-50"
                                >
                                    <Plus className="h-3 w-3" /> Thêm mục Menu
                                </button>
                            </div>
                            {navMenu.map((item, idx) => (
                                <div key={idx} className="flex flex-wrap items-center gap-2">
                                    <input
                                        value={item.label}
                                        onChange={(e) => {
                                            const next = [...navMenu]
                                            next[idx] = { ...item, label: e.target.value }
                                            updateTheme({ navMenu: next })
                                        }}
                                        placeholder="Tên menu (VD: Sản phẩm)"
                                        className="h-8 flex-1 min-w-[140px] rounded border px-2.5 text-xs"
                                    />
                                    <input
                                        value={item.href}
                                        onChange={(e) => {
                                            const next = [...navMenu]
                                            next[idx] = { ...item, href: e.target.value }
                                            updateTheme({ navMenu: next })
                                        }}
                                        placeholder="URL (VD: https://abc.com/san-pham)"
                                        className="h-8 flex-1 min-w-[200px] rounded border px-2.5 text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            updateTheme({ navMenu: navMenu.filter((_, i) => i !== idx) })
                                        }
                                        className="rounded p-1 text-red-600 hover:bg-red-50"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        {/* Footer Builder */}
                        <div className="space-y-2 border-t pt-3">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-700">Footer & Links</label>
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateTheme({
                                            footerLinks: [...footerLinks, { label: "", href: "" }]
                                        })
                                    }
                                    className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium hover:bg-slate-50"
                                >
                                    <Plus className="h-3 w-3" /> Thêm link Footer
                                </button>
                            </div>
                            <input
                                value={form.themeConfig.footerText || ""}
                                onChange={(e) => updateTheme({ footerText: e.target.value })}
                                placeholder="Copyright text (VD: © 2026 ABC Corp)"
                                className="h-8 w-full rounded border px-2.5 text-xs"
                            />
                            {footerLinks.map((fl, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                    <input
                                        value={fl.label}
                                        onChange={(e) => {
                                            const next = [...footerLinks]
                                            next[idx] = { ...fl, label: e.target.value }
                                            updateTheme({ footerLinks: next })
                                        }}
                                        placeholder="Nhãn link"
                                        className="h-8 flex-1 rounded border px-2.5 text-xs"
                                    />
                                    <input
                                        value={fl.href}
                                        onChange={(e) => {
                                            const next = [...footerLinks]
                                            next[idx] = { ...fl, href: e.target.value }
                                            updateTheme({ footerLinks: next })
                                        }}
                                        placeholder="URL"
                                        className="h-8 flex-1 rounded border px-2.5 text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            updateTheme({
                                                footerLinks: footerLinks.filter((_, i) => i !== idx)
                                            })
                                        }
                                        className="rounded p-1 text-red-600 hover:bg-red-50"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        {/* Plugins & Analytics */}
                        <div className="space-y-3 border-t pt-3">
                            <div className="text-xs font-bold text-slate-700">
                                Plugins &amp; Analytics (GA4, GTM, Pixel, Clarity, Custom Script)
                            </div>
                            <div className="grid gap-3 sm:grid-cols-4">
                                <div>
                                    <label className="block text-[11px] font-medium mb-1">Google Analytics (GA4)</label>
                                    <input
                                        value={form.themeConfig.plugins?.gaId || ""}
                                        onChange={(e) =>
                                            updateTheme({
                                                plugins: { ...form.themeConfig.plugins, gaId: e.target.value }
                                            })
                                        }
                                        placeholder="G-XXXXXXXXXX"
                                        className="h-8 w-full rounded border px-2.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium mb-1">Google Tag Manager</label>
                                    <input
                                        value={form.themeConfig.plugins?.gtmId || ""}
                                        onChange={(e) =>
                                            updateTheme({
                                                plugins: { ...form.themeConfig.plugins, gtmId: e.target.value }
                                            })
                                        }
                                        placeholder="GTM-XXXXXXX"
                                        className="h-8 w-full rounded border px-2.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium mb-1">Facebook Pixel ID</label>
                                    <input
                                        value={form.themeConfig.plugins?.fbPixelId || ""}
                                        onChange={(e) =>
                                            updateTheme({
                                                plugins: { ...form.themeConfig.plugins, fbPixelId: e.target.value }
                                            })
                                        }
                                        placeholder="1234567890"
                                        className="h-8 w-full rounded border px-2.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium mb-1">Microsoft Clarity ID</label>
                                    <input
                                        value={form.themeConfig.plugins?.clarityId || ""}
                                        onChange={(e) =>
                                            updateTheme({
                                                plugins: { ...form.themeConfig.plugins, clarityId: e.target.value }
                                            })
                                        }
                                        placeholder="abc123xyz"
                                        className="h-8 w-full rounded border px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="block text-[11px] font-medium mb-1">
                                        Custom &lt;head&gt; HTML / Script (GSC meta, AdSense, Chat...)
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={form.themeConfig.plugins?.customHeadHtml || ""}
                                        onChange={(e) =>
                                            updateTheme({
                                                plugins: {
                                                    ...form.themeConfig.plugins,
                                                    customHeadHtml: e.target.value
                                                }
                                            })
                                        }
                                        placeholder='<meta name="google-site-verification" content="..." />'
                                        className="w-full rounded border p-2 font-mono text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium mb-1">
                                        Custom &lt;body&gt; HTML / Script (Livechat, Widget...)
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={form.themeConfig.plugins?.customBodyHtml || ""}
                                        onChange={(e) =>
                                            updateTheme({
                                                plugins: {
                                                    ...form.themeConfig.plugins,
                                                    customBodyHtml: e.target.value
                                                }
                                            })
                                        }
                                        placeholder="<script>...</script>"
                                        className="w-full rounded border p-2 font-mono text-xs"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium mb-1">
                                    Webhook URL khi xuất bản bài mới (Slack / Discord / Rebuild trigger)
                                </label>
                                <input
                                    value={form.themeConfig.webhookUrl || ""}
                                    onChange={(e) => updateTheme({ webhookUrl: e.target.value })}
                                    placeholder="https://hooks.slack.com/services/..."
                                    className="h-8 w-full rounded border px-2.5 text-xs"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="rounded-lg border bg-white px-4 py-1.5 text-sm"
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            className="rounded-lg bg-blue-600 px-5 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                        >
                            Lưu cấu hình
                        </button>
                    </div>
                </form>
            )}

            {loading ? (
                <div className="py-8 text-center text-sm text-slate-500">Đang tải...</div>
            ) : (
                <table className="w-full text-left text-sm">
                    <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                        <tr>
                            <th className="px-3 py-3">Dự án</th>
                            <th className="px-3 py-3">Mount (Domain / Path)</th>
                            <th className="px-3 py-3">Layout</th>
                            <th className="px-3 py-3">Bài viết</th>
                            <th className="px-3 py-3">Lượt xem</th>
                            <th className="px-3 py-3 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {projects.map((p) => (
                            <tr key={p.id}>
                                <td className="px-3 py-3">
                                    <div className="flex items-center gap-2.5">
                                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.color }} />
                                        <div>
                                            <div className="font-medium">{p.name}</div>
                                            <div className="text-xs text-slate-400">{p.key}</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-3 py-3 text-xs">
                                    {p.mountHost ? (
                                        <code className="rounded bg-slate-100 px-1.5 py-0.5">
                                            {p.mountHost}
                                            {p.basePath === "/" ? "" : p.basePath}
                                        </code>
                                    ) : (
                                        <span className="text-slate-400">Chưa gắn host</span>
                                    )}
                                </td>
                                <td className="px-3 py-3 text-xs capitalize">
                                    {p.themeConfig?.layout || "grid"}
                                </td>
                                <td className="px-3 py-3">
                                    <a
                                        href={`/nimda/post?domain_id=${p.id}`}
                                        className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                                    >
                                        <FileText className="h-3.5 w-3.5" />
                                        {p.postCount || 0} bài
                                    </a>
                                </td>
                                <td className="px-3 py-3">
                                    <span className="inline-flex items-center gap-1">
                                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                                        {(p.totalViews || 0).toLocaleString("vi-VN")}
                                    </span>
                                </td>
                                <td className="px-3 py-3 text-right space-x-1">
                                    <button
                                        type="button"
                                        onClick={() => setEmbedProject(p)}
                                        title="Cấu hình Nginx / DNS"
                                        className="inline-flex p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                                    >
                                        <Code2 className="h-4 w-4" />
                                    </button>
                                    <a
                                        href={`/site/${p.key}?preview=1`}
                                        target="_blank"
                                        title="Xem trước giao diện Blog (không index sitemap)"
                                        className="inline-flex p-1.5 hover:bg-slate-100 rounded"
                                    >
                                        <ExternalLink className="h-4 w-4" />
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditing(p)
                                            setForm({
                                                name: p.name,
                                                key: p.key,
                                                link: p.link,
                                                description: p.description || "",
                                                logoUrl: p.logoUrl || "",
                                                color: p.color || "#2563eb",
                                                mountHost: p.mountHost || "",
                                                basePath: p.basePath || "/blog",
                                                themeConfig: {
                                                    ...emptyForm.themeConfig,
                                                    ...(p.themeConfig || {})
                                                }
                                            })
                                            setIsOpen(true)
                                        }}
                                        className="inline-flex p-1.5 hover:bg-slate-100 rounded"
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(p)}
                                        className="inline-flex p-1.5 text-red-600 hover:bg-red-50 rounded"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            <AssetPickerModal
                open={assetTarget !== null}
                onClose={() => setAssetTarget(null)}
                onSelect={(url) => {
                    if (assetTarget === "logo") {
                        setForm((prev) => ({ ...prev, logoUrl: url }))
                    } else if (assetTarget === "favicon") {
                        updateTheme({ faviconUrl: url })
                    }
                }}
            />

            {embedProject && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl space-y-4">
                        <div className="flex items-center justify-between border-b pb-3">
                            <h3 className="text-lg font-bold">
                                Cấu hình Domain cho {embedProject.name}
                            </h3>
                            <button type="button" onClick={() => setEmbedProject(null)}>
                                <X className="h-5 w-5 text-slate-500" />
                            </button>
                        </div>
                        <div className="space-y-3 text-xs">
                            <div>
                                <div className="font-semibold text-slate-700 mb-1">
                                    Cách A — Subpath (<code>abc.com/blog</code>) qua Nginx:
                                </div>
                                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-slate-100">{`location /blog {
    proxy_pass ${typeof window !== "undefined" ? window.location.origin : "https://cms.yourdomain.com"}/site/${embedProject.key};
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Blog-Base /blog;
}`}</pre>
                            </div>
                            <div>
                                <div className="font-semibold text-slate-700 mb-1">
                                    Cách B — Subdomain (<code>blog.bccd.com</code>):
                                </div>
                                <p className="text-slate-600 mb-1">
                                    1. Đặt <strong>Mount Host</strong> = <code>blog.bccd.com</code>, <strong>Base Path</strong> = <code>/</code>.
                                    <br />
                                    2. Trỏ DNS CNAME/A của <code>blog.bccd.com</code> về IP server CMS (hoặc proxy giữ header <code>Host</code> / <code>X-Forwarded-Host</code>).
                                </p>
                            </div>
                            <div className="border-t pt-3 flex justify-end">
                                <a
                                    href="/nimda/guide"
                                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                                >
                                    Xem hướng dẫn chi tiết &amp; copy nhanh (Nginx/Caddy/Cloudflare) →
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
