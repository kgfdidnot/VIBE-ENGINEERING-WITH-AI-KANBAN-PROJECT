"use client";

import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Pencil, Plus, X } from "lucide-react";
import { ACCENT_VARS } from "@/lib/accents";
import type { Column } from "@/lib/kanban";
import { KanbanCard } from "./KanbanCard";

interface KanbanColumnProps {
  column: Column;
  isDropTarget?: boolean;
  onRenameColumn: (columnId: string, title: string) => void;
  onAddCard: (
    columnId: string,
    title: string,
    details: string,
    assignee: string
  ) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
}

export function KanbanColumn({
  column,
  isDropTarget = false,
  onRenameColumn,
  onAddCard,
  onDeleteCard,
}: KanbanColumnProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(column.title);

  const [isAdding, setIsAdding] = useState(false);
  const [cardTitle, setCardTitle] = useState("");
  const [cardDetails, setCardDetails] = useState("");
  const [cardAssignee, setCardAssignee] = useState("");

  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: "column", columnId: column.id },
  });

  const highlighted = isOver || isDropTarget;
  const cardIds = useMemo(
    () => column.cards.map((card) => card.id),
    [column.cards]
  );
  const accent = ACCENT_VARS[column.accent];

  function startRenaming() {
    setDraftTitle(column.title);
    setIsEditingTitle(true);
  }

  function commitRename() {
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameColumn(column.id, trimmed);
    } else {
      setDraftTitle(column.title);
    }
    setIsEditingTitle(false);
  }

  function handleTitleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitRename();
    } else if (e.key === "Escape") {
      setDraftTitle(column.title);
      setIsEditingTitle(false);
    }
  }

  function resetAddForm() {
    setCardTitle("");
    setCardDetails("");
    setCardAssignee("");
    setIsAdding(false);
  }

  function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cardTitle.trim()) return;
    onAddCard(column.id, cardTitle, cardDetails, cardAssignee);
    resetAddForm();
  }

  return (
    <section
      ref={setNodeRef}
      data-testid={`column-${column.id}`}
      aria-label={column.title}
      className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-2xl border transition-colors"
      style={{
        backgroundColor: highlighted ? "var(--bg-column-over)" : "var(--bg-column)",
        borderColor: highlighted ? accent.color : "var(--border-subtle)",
      }}
    >
      <div
        className="h-1.5 w-full shrink-0"
        style={{ backgroundColor: accent.color }}
        aria-hidden="true"
      />

      <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5">
        {isEditingTitle ? (
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitRename}
            onKeyDown={handleTitleKeyDown}
            autoFocus
            aria-label="Column title"
            className="w-full rounded-lg border px-2.5 py-1 text-sm font-semibold focus:outline-2 focus:outline-[var(--accent-indigo)]"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: accent.color,
              color: "var(--text-primary)",
            }}
          />
        ) : (
          <button
            type="button"
            onClick={startRenaming}
            aria-label={`Rename column ${column.title}`}
            className="group/title flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
          >
            <h2 className="truncate text-sm font-semibold tracking-tight">
              {column.title}
            </h2>
            <Pencil
              className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover/title:opacity-70"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
          </button>
        )}

        <span
          className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
          style={{
            backgroundColor: accent.soft,
            color: accent.color,
          }}
        >
          {column.cards.length}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 px-3 py-1">
        <SortableContext
          items={cardIds}
          strategy={verticalListSortingStrategy}
        >
          {column.cards.length > 0 ? (
            column.cards.map((card) => (
              <KanbanCard
                key={card.id}
                card={card}
                columnId={column.id}
                onDelete={onDeleteCard}
              />
            ))
          ) : (
            <div
              className="flex flex-1 items-center justify-center rounded-xl border border-dashed p-4 text-center text-xs"
              style={{
                borderColor: "var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              Drop a card here
            </div>
          )}
        </SortableContext>
      </div>

      <div className="p-3 pt-2">
        {isAdding ? (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-2 rounded-xl border p-3"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <input
              type="text"
              value={cardTitle}
              onChange={(e) => setCardTitle(e.target.value)}
              placeholder="Card title"
              aria-label="Card title"
              autoFocus
              required
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:outline-2 focus:outline-[var(--accent-indigo)]"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <textarea
              value={cardDetails}
              onChange={(e) => setCardDetails(e.target.value)}
              placeholder="Details"
              aria-label="Card details"
              rows={2}
              className="w-full resize-none rounded-lg border px-2.5 py-1.5 text-xs focus:outline-2 focus:outline-[var(--accent-indigo)]"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <input
              type="text"
              value={cardAssignee}
              onChange={(e) => setCardAssignee(e.target.value)}
              placeholder="Responsible person"
              aria-label="Responsible person"
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-2 focus:outline-[var(--accent-indigo)]"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetAddForm}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: accent.color }}
              >
                Add card
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            aria-label={`Add card to ${column.title}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2 text-xs font-medium transition-colors hover:border-[var(--border-strong)] hover:bg-black/5 dark:hover:bg-white/5"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add card</span>
          </button>
        )}
      </div>
    </section>
  );
}
