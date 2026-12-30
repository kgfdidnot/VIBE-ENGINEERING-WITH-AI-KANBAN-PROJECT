"use client";

import { useRef, useState, type FormEvent } from "react";
import { Copy, Trash2, X } from "lucide-react";
import {
  getCardLane,
  getCardNoteColor,
  LANES,
  NOTE_COLORS,
  type Card,
  type Column,
  type LaneId,
  type NoteColor,
  type Project,
} from "@/lib/kanban";
import { useModalBehavior } from "@/lib/useModalBehavior";
import { PortraitAvatar } from "./PortraitAvatar";

interface CardModalProps {
  mode: "create" | "edit";
  columns: Column[];
  initialColumnId: string;
  initialLane?: LaneId;
  card?: Card;
  teamNames: string[];
  projects?: Project[];
  onClose: () => void;
  onSave: (payload: {
    title: string;
    details: string;
    assignee: string;
    targetColumnId: string;
    priority: NonNullable<Card["priority"]>;
    dueDate: string;
    labels: string[];
    projectId?: string;
    lane: LaneId;
    noteColor: NoteColor;
  }) => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
}

export function CardModal({
  mode,
  columns,
  initialColumnId,
  initialLane = "general",
  card,
  teamNames,
  projects = [],
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}: CardModalProps) {
  const [title, setTitle] = useState(card?.title ?? "");
  const [details, setDetails] = useState(card?.details ?? "");
  const [assignee, setAssignee] = useState(card?.assignee ?? "Unassigned");
  const [targetColumnId, setTargetColumnId] = useState(initialColumnId);
  const [priority, setPriority] = useState<NonNullable<Card["priority"]>>(
    card?.priority ?? "Medium"
  );
  const [dueDate, setDueDate] = useState(card?.dueDate ?? "");
  const [labels, setLabels] = useState(card?.labels?.join(", ") ?? "");
  const [projectId, setProjectId] = useState(card?.projectId ?? "");
  const [lane, setLane] = useState<LaneId>(card ? getCardLane(card) : initialLane);
  const [noteColor, setNoteColor] = useState<NoteColor>(
    card ? getCardNoteColor(card) : "yellow"
  );
  const dialogRef = useRef<HTMLDivElement>(null);

  useModalBehavior(dialogRef, onClose);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      title,
      details,
      assignee,
      targetColumnId,
      priority,
      dueDate,
      labels: labels
        .split(",")
        .map((label) => label.trim())
        .filter(Boolean),
      projectId: projectId || undefined,
      lane,
      noteColor,
    });
  }

  return (
    <div
      className="modal-backdrop card-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-modal-heading"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="modal-panel card-modal-sheet"
      >
        <div className="card-modal-grabber" aria-hidden="true" />
        <div className="card-modal-header">
          <h2 id="card-modal-heading">
            {mode === "create" ? "New Task" : "Task Details"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="card-modal-close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="card-modal-form">
          <div className="card-modal-field">
            <label htmlFor="modal-card-title">Title</label>
            <input
              id="modal-card-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title"
              required
              data-autofocus
            />
          </div>

          <div className="card-modal-field">
            <label htmlFor="modal-card-details">Details</label>
            <textarea
              id="modal-card-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Add clear context or acceptance notes"
              rows={3}
            />
          </div>

          <div className="card-modal-grid">
            <div className="card-modal-field">
              <label htmlFor="modal-card-column">Status</label>
              <select
                id="modal-card-column"
                value={targetColumnId}
                onChange={(e) => setTargetColumnId(e.target.value)}
              >
                {columns.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="card-modal-field">
              <label htmlFor="modal-card-lane">Lane</label>
              <select
                id="modal-card-lane"
                value={lane}
                onChange={(e) => setLane(e.target.value as LaneId)}
              >
                {LANES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="card-modal-grid">
            <div className="card-modal-field">
              <label htmlFor="modal-card-priority">Priority</label>
              <select
                id="modal-card-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as NonNullable<Card["priority"]>)
                }
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div className="card-modal-field">
              <label htmlFor="modal-card-due-date">Due date</label>
              <input
                id="modal-card-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="card-modal-grid">
            <div className="card-modal-field">
              <label htmlFor="modal-card-assignee">Responsible Person</label>
              <div className="card-modal-assignee-row">
                <PortraitAvatar name={assignee || "Unassigned"} size="md" />
                <select
                  id="modal-card-assignee"
                  value={assignee || "Unassigned"}
                  onChange={(e) => setAssignee(e.target.value)}
                >
                  <option value="Unassigned">Unassigned</option>
                  {teamNames
                    .filter((name) => name !== "Unassigned")
                    .map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="card-modal-field">
              <span className="card-modal-label">Note color</span>
              <div className="note-color-picker" role="group" aria-label="Note color">
                {NOTE_COLORS.map((swatch) => (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-pressed={noteColor === swatch.id}
                    onClick={() => setNoteColor(swatch.id)}
                    className={`note-color-btn${
                      noteColor === swatch.id ? " is-selected" : ""
                    }`}
                  >
                    <span
                      className="note-color-dot"
                      style={{ backgroundColor: swatch.bgVar }}
                      aria-hidden="true"
                    />
                    <span>{swatch.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="card-modal-grid">
            <div className="card-modal-field">
              <label htmlFor="modal-card-labels">Labels</label>
              <input
                id="modal-card-labels"
                type="text"
                value={labels}
                onChange={(e) => setLabels(e.target.value)}
                placeholder="Design, frontend"
              />
            </div>

            {projects.length > 0 && (
              <div className="card-modal-field">
                <label htmlFor="modal-card-project">Project</label>
                <select
                  id="modal-card-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                >
                  <option value="">No project</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="card-modal-footer">
            <div className="card-modal-footer-left">
              {mode === "edit" && onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="task-row-action danger"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}
              {mode === "edit" && onDuplicate && (
                <button
                  type="button"
                  onClick={onDuplicate}
                  className="task-row-action"
                >
                  <Copy size={14} aria-hidden="true" />
                  <span>Duplicate</span>
                </button>
              )}
            </div>

            <div className="card-modal-footer-right">
              <button type="button" onClick={onClose} className="task-row-action">
                Cancel
              </button>
              <button type="submit" className="page-primary-button">
                {mode === "create" ? "Create task" : "Save changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
