import { useEffect, useState } from 'react';
import { EditorContent, useEditor, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Table as TableIcon,
  Undo,
  Redo,
  AlignLeft,
  AlignCenter,
  AlignRight,
  SeparatorHorizontal,
  Search,
} from 'lucide-react';

export function RichTextEditor({
  contentJson,
  onChange,
  readOnly = false,
  placeholder = 'Start drafting contract text...',
  onEditorReady,
}: {
  contentJson: any;
  onChange?: (json: any) => void;
  readOnly?: boolean;
  placeholder?: string;
  onEditorReady?: (editor: Editor | null) => void;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchCount, setMatchCount] = useState<number | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder }),
    ],
    content: contentJson || { type: 'doc', content: [{ type: 'paragraph' }] },
    editable: !readOnly,
    onUpdate: ({ editor: ed }) => {
      onChange?.(ed.getJSON());
    },
  });

  useEffect(() => {
    onEditorReady?.(editor);
    return () => onEditorReady?.(null);
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    if (!editor || !contentJson) return;
    const current = JSON.stringify(editor.getJSON());
    const incoming = JSON.stringify(contentJson);
    if (current !== incoming && !editor.isFocused) {
      editor.commands.setContent(contentJson, { emitUpdate: false });
    }
  }, [editor, contentJson]);

  const handleSearch = (q: string) => {
    setSearchQuery(q);
    if (!editor || !q.trim()) {
      setMatchCount(null);
      return;
    }
    const text = editor.getText().toLowerCase();
    const escaped = q.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = text.match(new RegExp(escaped, 'g'));
    setMatchCount(matches ? matches.length : 0);
  };

  if (!editor) return null;

  const btnCls = (active: boolean) =>
    `rounded p-1.5 text-xs font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-indigo-100 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={btnCls(editor.isActive('heading', { level: 1 }))}
            title="Heading 1"
          >
            H1
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={btnCls(editor.isActive('heading', { level: 2 }))}
            title="Heading 2"
          >
            H2
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={btnCls(editor.isActive('heading', { level: 3 }))}
            title="Heading 3"
          >
            H3
          </button>
          <span className="mx-1 h-4 w-px bg-slate-300" />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={btnCls(editor.isActive('bold'))}
            title="Bold"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={btnCls(editor.isActive('italic'))}
            title="Italic"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={btnCls(editor.isActive('underline'))}
            title="Underline"
          >
            <UnderlineIcon className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-300" />
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            className={btnCls(editor.isActive({ textAlign: 'left' }))}
            title="Align Left"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            className={btnCls(editor.isActive({ textAlign: 'center' }))}
            title="Align Center"
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
            className={btnCls(editor.isActive({ textAlign: 'right' }))}
            title="Align Right"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-300" />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={btnCls(editor.isActive('bulletList'))}
            title="Bullet List"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={btnCls(editor.isActive('orderedList'))}
            title="Numbered List"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
            className={btnCls(editor.isActive('table'))}
            title="Insert Table"
          >
            <TableIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            className={btnCls(false)}
            title="Insert Page Break"
          >
            <SeparatorHorizontal className="h-3.5 w-3.5" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-300" />
          <button
            type="button"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            className={`${btnCls(false)} disabled:opacity-40`}
            title="Undo"
          >
            <Undo className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            className={`${btnCls(false)} disabled:opacity-40`}
            title="Redo"
          >
            <Redo className="h-3.5 w-3.5" />
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            {searchOpen && (
              <div className="flex items-center gap-1.5">
                <input
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Find in text..."
                  className="w-36 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />
                {matchCount !== null && (
                  <span className="text-[11px] font-medium text-slate-500">
                    {matchCount} match{matchCount === 1 ? '' : 'es'}
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className={btnCls(searchOpen)}
              title="Search within document"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="min-h-[420px] max-h-[680px] overflow-y-auto bg-slate-100/70 p-6">
        <div className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white px-10 py-8 shadow-xs">
          <EditorContent
            editor={editor}
            className="prose prose-sm max-w-none focus:outline-none [&_.ProseMirror]:min-h-[360px] [&_.ProseMirror]:outline-none [&_.ProseMirror_table]:w-full [&_.ProseMirror_table]:border-collapse [&_.ProseMirror_td]:border [&_.ProseMirror_td]:border-slate-300 [&_.ProseMirror_td]:p-2 [&_.ProseMirror_th]:border [&_.ProseMirror_th]:border-slate-300 [&_.ProseMirror_th]:bg-indigo-50 [&_.ProseMirror_th]:p-2 [&_.ProseMirror_th]:text-left [&_.ProseMirror_h1]:text-xl [&_.ProseMirror_h1]:font-bold [&_.ProseMirror_h2]:text-base [&_.ProseMirror_h2]:font-semibold [&_.ProseMirror_h2]:mt-4 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-5 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-5"
          />
        </div>
      </div>
    </div>
  );
}
