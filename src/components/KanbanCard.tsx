"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";
import { ACCENT_VARS } from "@/lib/accents";
import { getAssigneeAccent, getInitials, type Card } from "@/lib/kanban";

interface KanbanCardProps {
  card: Card;
  columnId: string;
  onDelete: (columnId: string, cardId: string) => void;
  isOverlay?: boolean;
}

export function KanbanCard({
  card,
  columnId,
  onDelete,
  isOverlay = false,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: "card", columnId },
    disabled: isOverlay,
  });

  const assigneeAccent = ACCENT_VARS[getAssigneeAccent(card.assignee)];
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    backgroundColor: "var(--bg-card)",
    borderColor: isOverlay ? "var(--accent-indigo)" : "var(--border-subtle)",
    boxShadow: isOverlay ? "var(--shadow-drag)" : "var(--shadow-card)",
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-testid={`card-${card.id}`}
      className={`group relative rounded-xl border p-3.5 transition-shadow ${
        isOverlay
          ? "rotate-1 cursor-grabbing"
          : "hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card-hover)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          {...attributes}
          {...listeners}
          aria-label={`Drag card ${card.title}`}
          className={`flex min-w-0 flex-1 items-start gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--accent-indigo)] ${
            isOverlay ? "cursor-grabbing" : "cursor-grab active:cursor-grabbing"
          }`}
        >
          <GripVertical
            className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-35 transition-opacity group-hover:opacity-75"
            style={{ color: "var(--text-muted)" }}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold leading-snug tracking-tight">
              {card.title}
            </h3>

            {card.details && (
              <p
                className="mt-1.5 text-xs leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {card.details}
              </p>
            )}
          </div>
        </div>

        {!isOverlay && (
          <button
            type="button"
            onClick={() => onDelete(columnId, card.id)}
            aria-label={`Delete card ${card.title}`}
            className="shrink-0 rounded-lg p-1 text-[var(--text-muted)] opacity-70 transition-colors hover:bg-[var(--accent-coral-soft)] hover:text-[var(--accent-coral)] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--accent-indigo)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div
        className="mt-3 flex items-center gap-2 border-t pt-2.5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
          style={{
            backgroundColor: assigneeAccent.soft,
            color: assigneeAccent.color,
          }}
          aria-hidden="true"
        >
          {getInitials(card.assignee)}
        </span>
        <span
          className="truncate text-xs font-medium"
          style={{ color: "var(--text-secondary)" }}
        >
          {card.assignee}
        </span>
      </div>
    </article>
  );
}
