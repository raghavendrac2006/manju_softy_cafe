import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ItemRow } from "@/lib/cloud-repo";

export function GridEditor({ items, onChange }: { items: ItemRow[]; onChange: (items: ItemRow[]) => void }) {
  const active = items.filter((item) => !item.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= active.length) return;
    const ordered = arrayMove(active, from, to).map((item, order) => ({ ...item, order }));
    onChange([...ordered, ...items.filter((item) => item.archived)]);
  };
  const end = ({ active: dragged, over }: DragEndEvent) => { if (over && dragged.id !== over.id) move(active.findIndex((item) => item.key === dragged.id), active.findIndex((item) => item.key === over.id)); };
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}><SortableContext items={active.map((item) => item.key)} strategy={rectSortingStrategy}>
    <ul className="space-y-3">{active.map((item, index) => <GridRow key={item.key} item={item} index={index} count={active.length} move={move} toggle={() => onChange(items.map((row) => row.key === item.key ? { ...row, inGrid: row.inGrid === false } : row))} />)}</ul>
  </SortableContext></DndContext>;
}
function GridRow({ item, index, count, move, toggle }: { item: ItemRow; index: number; count: number; move: (from: number, to: number) => void; toggle: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.key });
  return <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="rounded-xl border bg-card p-3">
    <div className="flex items-center gap-2"><Button variant="ghost" size="icon" className="size-14 shrink-0 touch-none [&_svg]:size-6" title={`Drag ${item.name}`} aria-label={`Drag ${item.name}`} {...attributes} {...listeners}><GripVertical /></Button>
      <label className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-lg font-semibold"><input type="checkbox" className="size-6 shrink-0 accent-primary" checked={item.inGrid !== false} onChange={toggle} aria-label={`Show ${item.name} in grid`} /><span className="break-words">{item.emoji} {item.name}</span></label></div>
    <div className="flex justify-end gap-2"><Button variant="outline" size="icon" className="size-14 [&_svg]:size-6" disabled={index === 0} title="Move earlier" aria-label={`Move ${item.name} earlier`} onClick={() => move(index, index - 1)}><ArrowUp /></Button><Button variant="outline" size="icon" className="size-14 [&_svg]:size-6" disabled={index === count - 1} title="Move later" aria-label={`Move ${item.name} later`} onClick={() => move(index, index + 1)}><ArrowDown /></Button></div>
  </li>;
}