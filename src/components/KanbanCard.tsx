"use client";

import { memo, useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  CalendarDays,
  Copy,
  GripVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  getCardLane,
  getCardNoteColor,
  getLaneLabel,
  isCardOverdue,
  LANES,
  type AccentColor,
  type Card,
  type Column,
  type LaneId,
} from "@/lib/kanban";
import { PortraitAvatar } from "./PortraitAvatar";

interface KanbanCardProps {
  card: Card;
  columnId: string;
  columnAccent: AccentColor;
  allColumns?: Column[];
  showLaneBadge?: boolean;
  dimmed?: boolean;
  justDropped?: boolean;
  onEdit: (columnId: string, card: Card) => void;
  onDelete: (columnId: string, cardId: string) => void;
  onDuplicate?: (columnId: string, cardId: string) => void;
  onMoveTo?: (
    columnId: string,
    cardId: string,
    targetColumnId: string,
    targetLane?: LaneId
  ) => void;
  isOverlay?: boolean;
}

function PriorityBadge({ priority }: { priority: NonNullable<Card["priority"]> }) {
  const Icon =
    priority === "High" ? ArrowUp : priority === "Low" ? ArrowDown : ArrowRight;
  return (
    <span className={`note-badge note-priority-${priority.toLowerCase()}`}>
      <Icon size={11} aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}

function KanbanCardInner({
  card,
  columnId,
  allColumns = [],
  showLaneBadge = false,
  dimmed = false,
  justDropped = false,
  onEdit,
  onDelete,
  onDuplicate,
  onMoveTo,
  isOverlay = false,
}: KanbanCardProps) {
  const [moveOpen, setMoveOpen] = useState(false);
  const moveRef = useRef<HTMLDivElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: { type: "card", columnId, lane: getCardLane(card) },
    disabled: isOverlay,
  });

  useEffect(() => {
    if (!moveOpen) return;
    function handlePointerDown(event: PointerEvent) {
      if (!moveRef.current?.contains(event.target as Node)) {
        setMoveOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMoveOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moveOpen]);

  const noteColor = getCardNoteColor(card);
  const lane = getCardLane(card);
  const overdue = isCardOverdue(card);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: dimmed && !isDragging ? 0.42 : 1,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-testid={`card-${card.id}`}
      data-note-color={noteColor}
      data-lane={lane}
      className={`sticky-note sticky-note-${noteColor} group${
        isOverlay
          ? " sticky-note-lifted"
          : isDragging
            ? " sticky-note-placeholder"
            : justDropped
              ? " sticky-note-settled"
              : ""
      }`}
    >
      <div className={isDragging ? "sticky-note-ghost-inner" : "sticky-note-inner"}>
        <div className="sticky-note-top">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag card ${card.title}`}
            className="sticky-drag-handle"
          >
            <GripVertical size={15} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="sticky-note-body"
            onClick={() => {
              if (!isOverlay) onEdit(columnId, card);
            }}
          >
            <h3 className="sticky-note-title">{card.title}</h3>
            {card.details && (
              <p className="sticky-note-details">{card.details}</p>
            )}
          </button>
        </div>

        {(card.priority || overdue || showLaneBadge || card.labels?.length) && (
          <div className="sticky-note-badges">
            {card.priority && <PriorityBadge priority={card.priority} />}
            {overdue && (
              <span className="note-badge note-overdue">
                <AlertTriangle size={11} aria-hidden="true" />
                <span>Overdue</span>
              </span>
            )}
            {showLaneBadge && (
              <span className="note-badge note-lane">{getLaneLabel(lane)}</span>
            )}
            {card.labels?.map((label) => (
              <span className="note-badge note-label" key={label}>
                {label}
              </span>
            ))}
          </div>
        )}

        <div className="sticky-note-footer">
          <div className="sticky-note-meta">
            <PortraitAvatar name={card.assignee} size="sm" />
            <span className="sticky-note-assignee">{card.assignee}</span>
            {card.dueDate && (
              <time
                className={`sticky-note-due${overdue ? " is-overdue" : ""}`}
                dateTime={card.dueDate}
              >
                <CalendarDays size={11} aria-hidden="true" />
                {new Date(`${card.dueDate}T12:00:00`).toLocaleDateString()}
              </time>
            )}
          </div>

          {!isOverlay && (
            <div className="sticky-note-actions">
              {onMoveTo && allColumns.length > 0 && (
                <div className="relative" ref={moveRef}>
                  <button
                    type="button"
                    onClick={() => setMoveOpen((prev) => !prev)}
                    aria-label={`Move card ${card.title}`}
                    aria-haspopup="menu"
                    aria-expanded={moveOpen}
                    title="Move to…"
                    className="sticky-action-btn"
                  >
                    <ArrowRightLeft size={13} aria-hidden="true" />
                  </button>
                  {moveOpen && (
                    <div
                      role="menu"
                      aria-label={`Move ${card.title}`}
                      className="move-to-menu popover-menu popover-top-right"
                    >
                      <div className="move-to-heading">Move to column</div>
                      {allColumns.map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          role="menuitem"
                          aria-current={col.id === columnId ? "true" : undefined}
                          disabled={col.id === columnId}
                          onClick={() => {
                            onMoveTo(columnId, card.id, col.id, lane);
                            setMoveOpen(false);
                          }}
                        >
                          {col.title}
                        </button>
                      ))}
                      <div className="move-to-heading">Move to lane</div>
                      {LANES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          aria-current={item.id === lane ? "true" : undefined}
                          disabled={item.id === lane}
                          onClick={() => {
                            onMoveTo(columnId, card.id, columnId, item.id);
                            setMoveOpen(false);
                          }}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {onDuplicate && (
                <button
                  type="button"
                  onClick={() => onDuplicate(columnId, card.id)}
                  aria-label={`Duplicate card ${card.title}`}
                  title="Duplicate"
                  className="sticky-action-btn"
                >
                  <Copy size={13} aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onEdit(columnId, card)}
                aria-label={`Edit card ${card.title}`}
                title="Edit"
                className="sticky-action-btn"
              >
                <Pencil size={13} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onDelete(columnId, card.id)}
                aria-label={`Delete card ${card.title}`}
                title="Delete"
                className="sticky-action-btn sticky-action-danger"
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export const KanbanCard = memo(KanbanCardInner);
