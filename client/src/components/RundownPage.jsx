import { useNavigate } from 'react-router-dom';
import { GripVertical, Play, ListOrdered } from 'lucide-react';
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
import { useStudioStore } from '../store/useStudioStore';

function SortableRundownRow({ script, index, onLaunch }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: script._id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  const words = script.content?.trim().split(/\s+/).filter(Boolean).length || 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 active:cursor-grabbing"
          title="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-800 font-mono-studio text-xs font-bold text-cyan-300">
          {index + 1}
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-zinc-100 font-malayalam">
            {script.author || script.title}
          </h3>
          <p className="truncate text-xs text-zinc-400 font-malayalam">
            {words} words · {script.content}
          </p>
        </div>
      </div>

      <button
        onClick={() => onLaunch(script._id)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
      >
        <Play className="h-3.5 w-3.5" />
        Go to Prompter
      </button>
    </div>
  );
}

export default function RundownPage({ scripts, setActiveScriptId }) {
  const navigate = useNavigate();
  const reorderScripts = useStudioStore((s) => s.reorderScripts);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = scripts.findIndex((s) => s._id === active.id);
    const newIdx = scripts.findIndex((s) => s._id === over.id);
    if (oldIdx !== -1 && newIdx !== -1) {
      reorderScripts(arrayMove(scripts, oldIdx, newIdx));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            <ListOrdered className="h-4 w-4 text-amber-400" />
            News Reading Rundown ({scripts.length})
          </h2>
          <p className="text-xs text-zinc-400">
            Drag and drop scripts to arrange the broadcast reading order.
          </p>
        </div>
      </div>

      {scripts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
          No scripts available in the rundown yet.
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={scripts.map((s) => s._id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2.5">
              {scripts.map((script, idx) => (
                <SortableRundownRow
                  key={script._id}
                  script={script}
                  index={idx}
                  onLaunch={(id) => {
                    setActiveScriptId(id);
                    navigate('/prompter');
                  }}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
