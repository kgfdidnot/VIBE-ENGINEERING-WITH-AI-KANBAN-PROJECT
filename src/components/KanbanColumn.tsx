"use client";

import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Pencil, Plus, X } from "lucide-react";
import {
  LANES,
  type BoardLayout,
  type Card,
  type Column,
  type LaneId,
} from "@/lib/kanban";
import { KanbanCard } from "./KanbanCard";

interface KanbanColumnProps {
  column: Column;
  allColumns: Column[];
  teamNames?: string[];
  layout: BoardLayout;
  isDropTarget?: boolean;
  justDroppedCardId?: string | null;
  highlightedMember: string | null;
  showLaneBadge?: boolean;
  onRenameColumn: (columnId: string, title: string) => void;
  onAddCard: (
    columnId: string,
    title: string,
    details: string,
    assignee: string,
    lane?: LaneId
  ) => void;
  onEditCard: (columnId: string, card: Card) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
  onDuplicateCard?: (columnId: string, cardId: string) => void;
  onMoveCardTo?: (
    columnId: string,
    cardId: string,
    targetColumnId: string,
    targetLane?: LaneId
  ) => void;
}

export function KanbanColumn({
  column,
  allColumns,
  teamNames = [],
  layout,
  isDropTarget = false,
  justDroppedCardId = null,
  highlightedMember,
  showLaneBadge = true,
  onRenameColumn,
  onAddCard,
  onEditCard,
  onDeleteCard,
  onDuplicateCard,
  onMoveCardTo,
}: KanbanColumnProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(column.title);

  const [isAdding, setIsAdding] = useState(false);
  const [cardTitle, setCardTitle] = useState("");
  const [cardDetails, setCardDetails] = useState("");
  const [cardAssignee, setCardAssignee] = useState("");
  const [cardLane, setCardLane] = useState<LaneId>("general");

  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { type: "column", columnId: column.id },
  });

  const highlighted = isOver || isDropTarget;
  const cardIds = useMemo(
    () => column.cards.map((card) => card.id),
    [column.cards]
  );
  const isVertical = layout === "vertical";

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
    setCardLane("general");
    setIsAdding(false);
  }

  function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cardTitle.trim()) return;
    onAddCard(column.id, cardTitle, cardDetails, cardAssignee, cardLane);
    resetAddForm();
  }

  return (
    <section
      ref={setNodeRef}
      id={`board-col-${column.id}`}
      data-testid={`column-${column.id}`}
      data-layout={layout}
      aria-label={column.title}
      className={`board-column${isVertical ? " is-vertical" : ""}${
        highlighted ? " is-drop-target" : ""
      }`}
    >
      <header className="board-column-header">
        {isEditingTitle ? (
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitRename}
            onKeyDown={handleTitleKeyDown}
            autoFocus
            aria-label="Column title"
            className="board-column-title-input"
          />
        ) : (
          <button
            type="button"
            onClick={startRenaming}
            aria-label={`Rename column ${column.title}`}
            className="board-column-title-btn"
          >
            <h2 className="board-column-title">{column.title}</h2>
            <Pencil className="board-column-pencil" size={13} aria-hidden="true" />
          </button>
        )}

        <div className="board-column-header-right">
          {isVertical && !isAdding && (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              aria-label={`Add card to ${column.title}`}
              className="board-column-inline-add"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Add card</span>
            </button>
          )}
          <span className="board-column-count" aria-label={`${column.cards.length} cards`}>
            {column.cards.length}
          </span>
        </div>
      </header>

      <div className={`board-column-cards${isVertical ? " is-grid" : ""}`}>
        <SortableContext
          items={cardIds}
          strategy={
            isVertical ? rectSortingStrategy : verticalListSortingStrategy
          }
        >
          {column.cards.length > 0 ? (
            column.cards.map((card) => (
              <KanbanCard
                key={card.id}
                card={card}
                columnId={column.id}
                columnAccent={column.accent}
                allColumns={allColumns}
                showLaneBadge={showLaneBadge}
                dimmed={
                  highlightedMember !== null &&
                  card.assignee !== highlightedMember
                }
                justDropped={justDroppedCardId === card.id}
                onEdit={onEditCard}
                onDelete={onDeleteCard}
                onDuplicate={onDuplicateCard}
                onMoveTo={onMoveCardTo}
              />
            ))
          ) : (
            <div className={`board-empty-drop${highlighted ? " is-over" : ""}`}>
              Drop a sticky note here
            </div>
          )}
        </SortableContext>
      </div>

      {(!isVertical || isAdding) && (
        <div className="board-column-footer">
          {isAdding ? (
            <form onSubmit={handleAddSubmit} className="board-add-form">
              <input
                type="text"
                value={cardTitle}
                onChange={(e) => setCardTitle(e.target.value)}
                placeholder="Task title"
                aria-label="Card title"
                autoFocus
                required
                className="board-add-input"
              />
              <textarea
                value={cardDetails}
                onChange={(e) => setCardDetails(e.target.value)}
                placeholder="Details (optional)"
                aria-label="Card details"
                rows={2}
                className="board-add-textarea"
              />
              <div className="board-add-row">
                <select
                  value={cardAssignee || "Unassigned"}
                  onChange={(e) => setCardAssignee(e.target.value)}
                  aria-label="Responsible person"
                  className="board-add-select"
                >
                  <option value="Unassigned">Unassigned</option>
                  {teamNames
                    .filter((member) => member !== "Unassigned")
                    .map((member) => (
                      <option key={member} value={member}>
                        {member}
                      </option>
                    ))}
                </select>
                <select
                  value={cardLane}
                  onChange={(e) => setCardLane(e.target.value as LaneId)}
                  aria-label="Lane"
                  className="board-add-select"
                >
                  {LANES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="board-add-actions">
                <button
                  type="button"
                  onClick={resetAddForm}
                  className="task-row-action"
                >
                  <X size={14} aria-hidden="true" />
                  <span>Cancel</span>
                </button>
                <button type="submit" className="page-primary-button">
                  Add card
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              aria-label={`Add card to ${column.title}`}
              className="board-add-trigger"
            >
              <Plus size={15} aria-hidden="true" />
              <span>Add card</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
