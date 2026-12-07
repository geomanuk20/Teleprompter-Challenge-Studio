import { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  Play,
  FileText,
  Globe,
  GripVertical,
  Bold,
  Italic,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { api } from '../services/api';
import { useStudioStore } from '../store/useStudioStore';

const EMPTY_FORM = {
  title: '',
  category: 'Breaking News',
  language: 'ml',
  estimatedWpm: 125,
  author: '',
  content: '',
};

function plainTextToHtml(text = '') {
  if (!text.trim()) return '<p></p>';
  return text
    .split(/\n+/)
    .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
    .join('');
}

function SortableScriptCard({ script, onLoadInPrompter, onEdit, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: script._id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  const wordCount = script.content.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 transition hover:border-zinc-700"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="mt-1 cursor-grab rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 active:cursor-grabbing"
            title="Drag to reorder"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                <Globe className="h-3 w-3" />
                {script.language.toUpperCase()}
              </span>
              <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] text-zinc-300">
                {script.category}
              </span>
              <span className="text-[11px] text-zinc-500">
                {wordCount} words · {script.estimatedWpm} WPM
                {script.author ? ` · Anchor: ${script.author}` : ''}
              </span>
            </div>
            <h3 className="mt-1.5 text-sm font-semibold text-zinc-100 font-malayalam">
              {script.title}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onLoadInPrompter(script._id)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
          >
            <Play className="h-3.5 w-3.5" />
            Load
          </button>
          <button
            onClick={() => onEdit(script)}
            className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:text-zinc-100"
            title="Edit script"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onDelete(script._id)}
            className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:text-rose-400"
            title="Delete script"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <p className="mt-2 line-clamp-3 pl-7 text-xs leading-relaxed text-zinc-400 font-malayalam">
        {script.content}
      </p>
    </div>
  );
}

export default function ScriptManager({ scripts, onRefresh, onLoadInPrompter }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const reorderScripts = useStudioStore((s) => s.reorderScripts);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const editor = useEditor({
    extensions: [StarterKit],
    content: plainTextToHtml(form.content),
    editorProps: {
      attributes: {
        class:
          'min-h-[210px] max-h-[340px] overflow-y-auto px-3 py-2.5 text-sm leading-relaxed text-zinc-100 focus:outline-none font-malayalam',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText({ blockSeparator: '\n\n' });
      setForm((prev) => ({ ...prev, content: text }));
    },
  });

  useEffect(() => {
    if (editor && form.content === '' && editor.getText().trim() !== '') {
      editor.commands.setContent('<p></p>');
    }
  }, [editor, form.content]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.content.trim()) {
      setErrorMsg('Please enter script content before saving.');
      return;
    }
    const payload = {
      ...form,
      title: form.author?.trim() || form.content.trim().split(/\n/)[0].slice(0, 60),
    };
    setSaving(true);
    setErrorMsg('');
    try {
      if (editingId) {
        await api.updateScript(editingId, payload);
      } else {
        await api.createScript(payload);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      editor?.commands.setContent('<p></p>');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save script.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (script) => {
    setEditingId(script._id);
    setForm({
      title: script.title,
      category: script.category || 'Breaking News',
      language: script.language || 'en',
      estimatedWpm: script.estimatedWpm || 130,
      author: script.author || 'Newsroom Desk',
      content: script.content,
    });
    editor?.commands.setContent(plainTextToHtml(script.content));
  };

  const handleDelete = async (id) => {
    await api.deleteScript(id);
    if (editingId === id) {
      setEditingId(null);
      setForm(EMPTY_FORM);
      editor?.commands.setContent('<p></p>');
    }
    await onRefresh();
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = scripts.findIndex((s) => s._id === active.id);
    const newIndex = scripts.findIndex((s) => s._id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      reorderScripts(arrayMove(scripts, oldIndex, newIndex));
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Tiptap News Script Editor Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 lg:col-span-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <FileText className="h-4 w-4 text-cyan-400" />
            {editingId ? 'Edit News Script' : 'New News Script'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
                editor?.commands.setContent('<p></p>');
              }}
              className="text-xs text-zinc-400 hover:text-zinc-200"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400">Anchor Name</label>
          <input
            type="text"
            required
            autoComplete="off"
            value={form.author}
            onChange={(e) => setForm({ ...form, author: e.target.value })}
            placeholder="e.g. Ananya Nair"
            className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400">
            Teleprompter Script Body (Tiptap Editor · Noto Sans Malayalam)
          </label>
          <div className="mt-1 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 focus-within:border-cyan-500">
            <div className="flex flex-wrap items-center gap-1 border-b border-zinc-800 bg-zinc-900/70 px-2 py-1.5">
              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleBold().run()}
                className={`rounded p-1.5 text-xs ${
                  editor?.isActive('bold') ? 'bg-cyan-500/20 text-cyan-300' : 'text-zinc-400 hover:text-zinc-100'
                }`}
                title="Bold"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                className={`rounded p-1.5 text-xs ${
                  editor?.isActive('italic') ? 'bg-cyan-500/20 text-cyan-300' : 'text-zinc-400 hover:text-zinc-100'
                }`}
                title="Italic"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().undo().run()}
                className="rounded p-1.5 text-xs text-zinc-400 hover:text-zinc-100"
                title="Undo"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().redo().run()}
                className="rounded p-1.5 text-xs text-zinc-400 hover:text-zinc-100"
                title="Redo"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().insertContent(' [PAUSE 2s] ').run()}
                className="ml-auto rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                + [PAUSE 2s]
              </button>
            </div>
            <EditorContent editor={editor} />
          </div>
        </div>

        {errorMsg && (
          <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {saving ? 'Saving…' : editingId ? 'Update Script' : 'Save News Script'}
        </button>
      </form>

      {/* Drag-and-Drop Reorderable Script List */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-100">
            Newsroom Scripts ({scripts.length})
          </h2>
          <span className="text-xs text-zinc-500">Drag handle to reorder</span>
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={scripts.map((s) => s._id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {scripts.map((script) => (
                <SortableScriptCard
                  key={script._id}
                  script={script}
                  onLoadInPrompter={onLoadInPrompter}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}
