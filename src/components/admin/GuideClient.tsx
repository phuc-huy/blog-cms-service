import { useEffect, useState } from "react"
import { Check, CheckCircle2, Copy, Globe, Server, Sparkles } from "lucide-react"

interface ProjectOption {
    id: string
    name: string
    key: string
    link: string
    mountHost: string
    basePath: string
}

function CopyCodeBlock({ label, code }: { label: string; code: string }) {
    const [copied, setCopied] = useState(false)

    const handleCopy = () => {
        navigator.clipboard.writeText(code)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
    }

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">{label}</span>
                <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                    {copied ? (
                        <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Đã copy
                        </>
                    ) : (
                        <>
                            <Copy className="h-3 w-3" />
                            Copy
                        </>
                    )}
                </button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3.5 text-xs leading-relaxed text-slate-100">
                <code>{code}</code>
            </pre>
        </div>
    )
}

export default function GuideClient() {
    const [projects, setProjects] = useState<ProjectOption[]>([])
    const [selectedKey, setSelectedKey] = useState("usefulgo")
    const [targetHost, setTargetHost] = useState("usefulgo.com")
    const [mountMode, setMountMode] = useState<"subpath" | "subdomain">("subpath")
    const [cmsOrigin, setCmsOrigin] = useState("https://cms.yourdomain.com")
    const [proxyTab, setProxyTab] = useState<"nginx" | "nextjs" | "vercel" | "caddy" | "cloudflare">("nginx")

    useEffect(() => {
        if (typeof window !== "undefined" && window.location.hostname !== "localhost") {
            setCmsOrigin(window.location.origin)
        }
        fetch("/api/nimda/domain")
            .then((r) => (r.ok ? r.json() : []))
            .then((list: ProjectOption[]) => {
                setProjects(list)
                if (list.length > 0) {
                    const first = list[0]
                    setSelectedKey(first.key)
                    setTargetHost(first.mountHost || first.key + ".com")
                    setMountMode(first.basePath === "/" ? "subdomain" : "subpath")
                }
            })
            .catch(() => {})
    }, [])

    const handleSelectProject = (key: string) => {
        setSelectedKey(key)
        const found = projects.find((p) => p.key === key)
        if (found) {
            let fallbackHost = `${found.key}.com`
            try {
                fallbackHost = new URL(found.link).hostname
            } catch {
                // ignore
            }
            setTargetHost(found.mountHost || fallbackHost)
            setMountMode(found.basePath === "/" ? "subdomain" : "subpath")
        }
    }

    const nginxCode =
        mountMode === "subpath"
            ? `location /blog {
    proxy_pass ${cmsOrigin}/site/${selectedKey};
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Blog-Base /blog;
}`
            : `server {
    listen 80;
    server_name ${targetHost};

    location / {
        proxy_pass ${cmsOrigin};
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}`

    const caddyCode =
        mountMode === "subpath"
            ? `handle /blog* {
    uri strip_prefix /blog
    rewrite * /site/${selectedKey}{uri}
    reverse_proxy ${cmsOrigin} {
        header_up X-Forwarded-Host {host}
        header_up X-Forwarded-Proto {scheme}
        header_up X-Blog-Base /blog
    }
}`
            : `${targetHost} {
    reverse_proxy ${cmsOrigin} {
        header_up Host {host}
        header_up X-Forwarded-Host {host}
        header_up X-Forwarded-Proto {scheme}
    }
}`

    const cfWorkerCode =
        mountMode === "subpath"
            ? `export default {
  async fetch(request) {
    const url = new URL(request.url);
    const targetPath = url.pathname.replace(/^\\/blog/, "/site/${selectedKey}");
    const targetUrl = "${cmsOrigin}" + targetPath + url.search;
    const headers = new Headers(request.headers);
    headers.set("X-Forwarded-Host", url.host);
    headers.set("X-Forwarded-Proto", "https");
    headers.set("X-Blog-Base", "/blog");
    return fetch(targetUrl, { method: request.method, headers });
  }
};`
            : `// Với Subdomain (${targetHost}): chỉ cần trỏ DNS CNAME về server CMS!`

    const nextjsCode = `// next.config.js (trên ${targetHost})
async rewrites() {
  return [
    { source: '/blog', destination: '${cmsOrigin}/site/${selectedKey}?embed=1' },
    { source: '/blog/:path*', destination: '${cmsOrigin}/site/${selectedKey}/:path*?embed=1' },
  ]
}`

    const vercelCode = `// vercel.json (trên ${targetHost})
{
  "rewrites": [
    { "source": "/blog", "destination": "${cmsOrigin}/site/${selectedKey}?embed=1" },
    { "source": "/blog/:path*", "destination": "${cmsOrigin}/site/${selectedKey}/:path*?embed=1" }
  ]
}`

    const robotsLine =
        mountMode === "subpath"
            ? `Sitemap: https://${targetHost}/blog/sitemap.xml`
            : `Sitemap: https://${targetHost}/sitemap.xml`

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <div className="rounded-xl border bg-white p-6 shadow-sm">
                <h1 className="text-2xl font-bold text-slate-900">
                    Hướng dẫn gắn Blog cho các Website khác
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                    Chỉ cần 3 bước đơn giản để gắn <code>abc.com/blog</code> hoặc{" "}
                    <code>blog.bccd.com</code> lấy bài viết, giao diện, logo, menu và SEO từ hệ thống này.
                </p>
            </div>

            {/* Step 1 */}
            <div className="rounded-xl border bg-white p-6 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Server className="h-5 w-5 text-blue-600" />
                    <span>Bước 1: Cấu hình 1 lần trên Server CMS (.env)</span>
                </div>
                <p className="text-sm text-slate-600">
                    Đảm bảo file <code>.env</code> trên server chạy CMS này đã điền đúng domain công khai của CMS (để ảnh{" "}
                    <code>/uploads/...</code> và API đếm lượt xem hoạt động đúng trên mọi website):
                </p>
                <CopyCodeBlock
                    label="File .env trên server CMS"
                    code={`PUBLIC_SITE_URL=${cmsOrigin}`}
                />
            </div>

            {/* Step 2 */}
            <div className="rounded-xl border bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Sparkles className="h-5 w-5 text-purple-600" />
                    <span>Bước 2: Tạo Dự án & Giao diện trong Admin (/nimda/domain)</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-1.5">
                        <div className="text-sm font-bold text-blue-900">
                            Kiểu A: Gắn vào thư mục con (VD: usefulgo.com/blog)
                        </div>
                        <ul className="text-xs text-blue-950 space-y-1 list-disc pl-4">
                            <li><strong>Key</strong>: <code>usefulgo</code></li>
                            <li><strong>Mount Host</strong>: <code>usefulgo.com</code></li>
                            <li><strong>Base Path</strong>: <code>/blog</code></li>
                            <li>Chọn Layout, Logo, Màu sắc và Menu giống website gốc.</li>
                        </ul>
                    </div>

                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5">
                        <div className="text-sm font-bold text-emerald-900">
                            Kiểu B: Gắn vào Subdomain (VD: blog.bccd.com)
                        </div>
                        <ul className="text-xs text-emerald-950 space-y-1 list-disc pl-4">
                            <li><strong>Key</strong>: <code>bccd</code></li>
                            <li><strong>Mount Host</strong>: <code>blog.bccd.com</code></li>
                            <li><strong>Base Path</strong>: <code>/</code></li>
                            <li>Trỏ DNS (A / CNAME) của <code>blog.bccd.com</code> về IP server CMS.</li>
                        </ul>
                    </div>
                </div>
                <a
                    href="/nimda/domain"
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                    Mở trang Quản lý Dự án →
                </a>
            </div>

            {/* Step 3: Interactive Generator */}
            <div className="rounded-xl border bg-white p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Globe className="h-5 w-5 text-emerald-600" />
                    <span>Bước 3: Copy cấu hình cho Website của bạn</span>
                </div>

                <div className="grid gap-4 rounded-lg border bg-slate-50 p-4 sm:grid-cols-4">
                    <div>
                        <label className="block text-xs font-medium mb-1">Chọn dự án có sẵn</label>
                        <select
                            value={selectedKey}
                            onChange={(e) => handleSelectProject(e.target.value)}
                            className="h-9 w-full rounded-lg border bg-white px-2.5 text-sm"
                        >
                            {projects.length === 0 ? (
                                <option value="usefulgo">usefulgo (ví dụ)</option>
                            ) : (
                                projects.map((p) => (
                                    <option key={p.id} value={p.key}>
                                        {p.name} ({p.key})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium mb-1">Domain website</label>
                        <input
                            value={targetHost}
                            onChange={(e) => setTargetHost(e.target.value)}
                            placeholder="usefulgo.com"
                            className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium mb-1">Kiểu gắn</label>
                        <select
                            value={mountMode}
                            onChange={(e) =>
                                setMountMode(e.target.value as "subpath" | "subdomain")
                            }
                            className="h-9 w-full rounded-lg border bg-white px-2.5 text-sm"
                        >
                            <option value="subpath">/blog (Subpath)</option>
                            <option value="subdomain">/ (Subdomain)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium mb-1">URL Server CMS</label>
                        <input
                            value={cmsOrigin}
                            onChange={(e) => setCmsOrigin(e.target.value)}
                            placeholder="https://cms.yourdomain.com"
                            className="h-9 w-full rounded-lg border bg-white px-3 text-sm"
                        />
                    </div>
                </div>

                {/* Proxy Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {[
                        { id: "nginx", label: "Nginx" },
                        { id: "nextjs", label: "Next.js (2 dòng)" },
                        { id: "vercel", label: "Vercel (vercel.json)" },
                        { id: "caddy", label: "Caddy" },
                        { id: "cloudflare", label: "Cloudflare Worker" }
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setProxyTab(tab.id as typeof proxyTab)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                proxyTab === tab.id
                                    ? "bg-blue-600 text-white"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {proxyTab === "nginx" && (
                    <CopyCodeBlock label="Dán vào file cấu hình Nginx của website đích" code={nginxCode} />
                )}
                {proxyTab === "nextjs" && (
                    <CopyCodeBlock label="Dán vào next.config.js của website đích (không cần header)" code={nextjsCode} />
                )}
                {proxyTab === "vercel" && (
                    <CopyCodeBlock label="Dán vào vercel.json của website đích (không cần header)" code={vercelCode} />
                )}
                {proxyTab === "caddy" && (
                    <CopyCodeBlock label="Dán vào Caddyfile của website đích" code={caddyCode} />
                )}
                {proxyTab === "cloudflare" && (
                    <CopyCodeBlock label="Cloudflare Worker Route (/blog*)" code={cfWorkerCode} />
                )}

                <CopyCodeBlock
                    label="Thêm vào robots.txt của website đích (để Google index nhanh)"
                    code={robotsLine}
                />
            </div>

            {/* Step 4: Checklist */}
            <div className="rounded-xl border bg-white p-6 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span>Bước 4: Checklist kiểm tra nhanh</span>
                </div>
                <ul className="space-y-2 text-sm text-slate-600">
                    <li>
                        1. Mở <code>https://{targetHost}{mountMode === "subpath" ? "/blog" : ""}</code> — kiểm tra hiển thị đúng Logo, Menu và danh sách bài viết.
                    </li>
                    <li>
                        2. Bấm Ctrl+U (View Source) kiểm tra thẻ <code>&lt;link rel=&quot;canonical&quot;&gt;</code> trỏ đúng về <code>https://{targetHost}</code> và có <code>index, follow</code>.
                    </li>
                    <li>
                        3. Mở <code>https://{targetHost}{mountMode === "subpath" ? "/blog" : ""}/sitemap.xml</code> — kiểm tra ra danh sách link bài viết chuẩn XML.
                    </li>
                </ul>
            </div>
        </div>
    )
}
