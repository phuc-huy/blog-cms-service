import { useState } from "react"
import { EditorContent, useEditor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Image from "@tiptap/extension-image"
import Link from "@tiptap/extension-link"
import Placeholder from "@tiptap/extension-placeholder"
import Table from "@tiptap/extension-table"
import TableRow from "@tiptap/extension-table-row"
import TableCell from "@tiptap/extension-table-cell"
import TableHeader from "@tiptap/extension-table-header"
import Youtube from "@tiptap/extension-youtube"
import {
    Bold,
    Code,
    Heading2,
    Heading3,
    Image as ImageIcon,
    Italic,
    Link as LinkIcon,
    List,
    ListOrdered,
    Quote,
    Table as TableIcon,
    Youtube as YoutubeIcon
} from "lucide-react"
import AssetPickerModal from "./AssetPickerModal"

interface RichTextEditorProps {
    initialContent?: string
    onChange: (html: string) => void
}

export default function RichTextEditor({ initialContent = "", onChange }: RichTextEditorProps) {
    const [assetModalOpen, setAssetModalOpen] = useState(false)

    const editor = useEditor({
        extensions: [
            StarterKit,
            Image.configure({
                HTMLAttributes: { class: "rounded-xl max-w-full h-auto my-4" }
            }),
            Link.configure({
                openOnClick: false,
                HTMLAttributes: { class: "text-blue-600 underline" }
            }),
            Table.configure({
                resizable: true,
                HTMLAttributes: { class: "border-collapse table-auto w-full my-4" }
            }),
            TableRow,
            TableHeader,
            TableCell,
            Youtube.configure({
                HTMLAttributes: { class: "w-full aspect-video rounded-xl my-4" }
            }),
            Placeholder.configure({
                placeholder: "Bắt đầu viết nội dung bài viết tại đây..."
            })
        ],
        content: initialContent,
        immediatelyRender: false,
        editorProps: {
            attributes: {
                class: "prose prose-slate max-w-none min-h-[380px] p-4 focus:outline-none"
            }
        },
        onUpdate: ({ editor: ed }) => {
            onChange(ed.getHTML())
        }
    })

    const addLink = () => {
        if (!editor) return
        const url = window.prompt("Nhập URL liên kết:")
        if (url) {
            editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run()
        }
    }

    const addYoutube = () => {
        if (!editor) return
        const url = window.prompt("Nhập link video YouTube:")
        if (url) {
            editor.commands.setYoutubeVideo({ src: url, width: 640, height: 360 })
        }
    }

    const addTable = () => {
        if (!editor) return
        editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
    }

    const btnClass = (active = false) =>
        `rounded p-1.5 text-sm transition-colors ${
            active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-200"
        }`

    return (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center gap-1 border-b bg-slate-50 px-3 py-2">
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleBold().run()}
                    className={btnClass(editor?.isActive("bold"))}
                    title="Bold"
                >
                    <Bold className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleItalic().run()}
                    className={btnClass(editor?.isActive("italic"))}
                    title="Italic"
                >
                    <Italic className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                    className={btnClass(editor?.isActive("heading", { level: 2 }))}
                    title="Heading 2"
                >
                    <Heading2 className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                    className={btnClass(editor?.isActive("heading", { level: 3 }))}
                    title="Heading 3"
                >
                    <Heading3 className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleBulletList().run()}
                    className={btnClass(editor?.isActive("bulletList"))}
                    title="Bullet List"
                >
                    <List className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                    className={btnClass(editor?.isActive("orderedList"))}
                    title="Ordered List"
                >
                    <ListOrdered className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                    className={btnClass(editor?.isActive("blockquote"))}
                    title="Quote / Callout"
                >
                    <Quote className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                    className={btnClass(editor?.isActive("codeBlock"))}
                    title="Code Block"
                >
                    <Code className="h-4 w-4" />
                </button>
                <button type="button" onClick={addLink} className={btnClass(editor?.isActive("link"))} title="Link">
                    <LinkIcon className="h-4 w-4" />
                </button>
                <button type="button" onClick={addTable} className={btnClass(editor?.isActive("table"))} title="Chèn Bảng (Table)">
                    <TableIcon className="h-4 w-4" />
                </button>
                <button type="button" onClick={addYoutube} className={btnClass()} title="Chèn Video YouTube">
                    <YoutubeIcon className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    onClick={() => setAssetModalOpen(true)}
                    className="ml-1 inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Chèn ảnh / Assets
                </button>
            </div>

            <EditorContent editor={editor} />

            <AssetPickerModal
                open={assetModalOpen}
                onClose={() => setAssetModalOpen(false)}
                onSelect={(url) => {
                    editor?.chain().focus().setImage({ src: url }).run()
                }}
            />
        </div>
    )
}
