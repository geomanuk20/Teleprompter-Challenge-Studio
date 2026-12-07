import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save, Bold, Italic, Undo2, Redo2 } from 'lucide-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { api } from '../services/api';

function plainTextToHtml(text = '') {
  if (!text.trim()) return '<p></p>';
  return text
    .split(/\n+/)
    .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
    .join('');
}

export default function ScriptEditorPage({ scripts, onRefresh }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';
  const existing = isNew ? null : scripts.find((s) => s._id === id);

  const [author, setAuthor] = useState(existing?.author || '');
  const [content, setContent] = useState(existing?.content || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const editor = useEditor({
    extensions: [StarterKit],
    content: plainTextToHtml(existing?.content || ''),
    editorProps: {
      attributes: {
        class:
          'min-h-[340px] max-h-[55vh] overflow-y-auto px-4 py-3 text-base leading-relaxed text-zinc-100 focus:outline-none font-malayalam',
      },
    },
    onUpdate: ({ editor: ed }) => {
      setContent(ed.getText({ blockSeparator: '\n\n' }));
    },
  });

  useEffect(() => {
    if (existing) {
      setAuthor(existing.author || existing.title || '');
      setContent(existing.content || '');
      editor?.commands.setContent(plainTextToHtml(existing.content || ''));
    }
  }, [existing?._id, editor]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!content.trim()) {
      setErrorMsg('Please enter script content.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const payload = {
        author: author.trim(),
        title: author.trim() || content.trim().split(/\n/)[0].slice(0, 60),
        content,
        language: 'ml',
        category: 'Breaking News',
        estimatedWpm: 125,
      };
      if (isNew) {
        await api.createScript(payload);
      } else {
        await api.updateScript(id, payload);
      }
      await onRefresh();
      navigate('/scripts');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save script.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
        <div className="flex items-center gap-3">
          <Link
            to="/scripts"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Scripts
          </Link>
          <h2 className="text-base font-semibold text-zinc-100">
            {isNew ? 'New News Script' : `Edit Script: ${existing?.author || existing?.title || id}`}
          </h2>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : 'Save Script'}
        </button>
      </div>

      <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div>
          <label className="block text-xs font-medium text-zinc-400">Anchor Name</label>
          <input
            type="text"
            required
            autoComplete="off"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="e.g. Ananya Nair"
            className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400">
            Script Body (Tiptap Editor · Noto Sans Malayalam)
          </label>
          <div className="mt-1 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 focus-within:border-cyan-500">
            <div className="flex flex-wrap items-center gap-1 border-b border-zinc-800 bg-zinc-900/70 px-3 py-2">
              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleBold().run()}
                className="rounded p-1.5 text-zinc-400 hover:text-zinc-100"
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                className="rounded p-1.5 text-zinc-400 hover:text-zinc-100"
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().undo().run()}
                className="rounded p-1.5 text-zinc-400 hover:text-zinc-100"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().redo().run()}
                className="rounded p-1.5 text-zinc-400 hover:text-zinc-100"
              >
                <Redo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => editor?.chain().focus().insertContent(' [PAUSE 2s] ').run()}
                className="ml-auto rounded bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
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
      </div>
    </form>
  );
}
