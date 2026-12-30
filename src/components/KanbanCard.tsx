"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { ACCENT_VARS } from "@/lib/accents";
import { type AccentColor, type Card } from "@/lib/kanban";
import { useSpotlight } from "@/lib/useSpotlight";
import { PortraitAvatar } from "./PortraitAvatar";

interface KanbanCardProps {
  card: Card;
  columnId: string;
  columnAccent: AccentColor;
  dimmed?: boolean;
  justDropped?: boolean;
  onEdit: (columnId: string, card: Card) => void;
  onDelete: (columnId: string, cardId: string) => void;
  isOverlay?: boolean;
}

export function KanbanCard({
  card,
  columnId,
  columnAccent,
  dimmed = false,
  justDropped = false,
  onEdit,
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

  const spotlight = useSpotlight<HTMLElement>();
  const stripeAccent = ACCENT_VARS[columnAccent];

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    backgroundColor: isDragging ? "var(--accent-primary-soft)" : "var(--bg-card)",
    borderColor: isOverlay || isDragging ? "var(--accent-primary)" : "var(--border-subtle)",
    boxShadow: isOverlay ? "var(--shadow-drag)" : isDragging ? "none" : "var(--shadow-card)",
    opacity: dimmed && !isDragging ? 0.42 : 1,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-testid={`card-${card.id}`}
      onPointerMove={isOverlay || isDragging ? undefined : spotlight.onPointerMove}
      onPointerLeave={isOverlay || isDragging ? undefined : spotlight.onPointerLeave}
      className={`kanban-card spotlight-surface group relative overflow-hidden rounded-xl border p-3.5 pl-4 transition-[transform,background-color,border-color,opacity] duration-150 ${
        isOverlay
          ? "kanban-card-lifted cursor-grabbing"
          : isDragging
            ? "kanban-card-placeholder border-dashed"
            : justDropped
              ? "kanban-card-settled"
              : "hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]"
      }`}
    >
      <span
        className="absolute top-3 bottom-3 left-0 w-[3px] rounded-r-full"
        style={{ backgroundColor: stripeAccent.color, opacity: isDragging ? 0.45 : 1 }}
        aria-hidden="true"
      />

      <div className={isDragging ? "opacity-20" : undefined}>
        <div className="flex items-start justify-between gap-2">
          <div
            {...attributes}
            {...listeners}
            onClick={() => {
              if (!isOverlay) onEdit(columnId, card);
            }}
            aria-label={`Drag card ${card.title}`}
            className={`flex min-w-0 flex-1 items-start gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
              isOverlay ? "cursor-grabbing" : "cursor-grab active:cursor-grabbing"
            }`}
            style={{ touchAction: isOverlay ? undefined : "pan-y" }}
          >
            <GripVertical
              className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-30 transition-opacity group-hover:opacity-80"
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
              {(card.priority || card.labels?.length) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {card.priority && (
                    <span className={`priority-chip priority-${card.priority.toLowerCase()}`}>
                      {card.priority}
                    </span>
                  )}
                  {card.labels?.map((label) => (
                    <span className="task-label-chip" key={label}>
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {!isOverlay && (
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onEdit(columnId, card)}
                aria-label={`Edit card ${card.title}`}
                className="rounded-lg p-1 text-[var(--text-muted)] opacity-0 transition-all group-hover:opacity-80 hover:bg-[var(--accent-primary-soft)] hover:text-[var(--accent-primary)] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(columnId, card.id)}
                aria-label={`Delete card ${card.title}`}
                className="rounded-lg p-1 text-[var(--text-muted)] opacity-70 transition-colors hover:bg-[var(--accent-secondary-soft)] hover:text-[var(--accent-secondary)] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div
          className="mt-3 flex items-center gap-2 border-t pt-2.5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <PortraitAvatar name={card.assignee} size="md" />
          <span
            className="truncate text-xs font-medium"
            style={{ color: "var(--text-secondary)" }}
          >
            {card.assignee}
          </span>
          {card.dueDate && (
            <time className="task-due-date" dateTime={card.dueDate}>
              {new Date(`${card.dueDate}T12:00:00`).toLocaleDateString()}
            </time>
          )}
        </div>
      </div>
    </article>
  );
}
