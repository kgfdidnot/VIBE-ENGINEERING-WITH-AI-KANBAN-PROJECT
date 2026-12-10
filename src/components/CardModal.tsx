"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Trash2, X } from "lucide-react";
import { ACCENT_VARS } from "@/lib/accents";
import { getAssigneeAccent, type Card, type Column, type Project } from "@/lib/kanban";
import { PortraitAvatar } from "./PortraitAvatar";

interface CardModalProps {
  mode: "create" | "edit";
  columns: Column[];
  initialColumnId: string;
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
  }) => void;
  onDelete?: () => void;
}

export function CardModal({
  mode,
  columns,
  initialColumnId,
  card,
  teamNames,
  projects = [],
  onClose,
  onSave,
  onDelete,
}: CardModalProps) {
  const [title, setTitle] = useState(card?.title ?? "");
  const [details, setDetails] = useState(card?.details ?? "");
  const [assignee, setAssignee] = useState(card?.assignee ?? "");
  const [targetColumnId, setTargetColumnId] = useState(initialColumnId);
  const [priority, setPriority] = useState<NonNullable<Card["priority"]>>(card?.priority ?? "Medium");
  const [dueDate, setDueDate] = useState(card?.dueDate ?? "");
  const [labels, setLabels] = useState(card?.labels?.join(", ") ?? "");
  const [projectId, setProjectId] = useState(card?.projectId ?? "");

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({ title, details, assignee, targetColumnId, priority, dueDate, labels: labels.split(",").map((label) => label.trim()).filter(Boolean), projectId: projectId || undefined });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: "var(--surface-overlay)" }}
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-modal-heading"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: "var(--bg-modal)",
          borderColor: "var(--border-subtle)",
          boxShadow: "var(--shadow-modal)",
        }}
      >
        <div
          className="h-1 w-full"
          style={{
            background:
              "linear-gradient(90deg, var(--accent-primary), var(--accent-tertiary), var(--accent-secondary))",
          }}
          aria-hidden="true"
        />

        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <h2 id="card-modal-heading" className="text-base font-semibold tracking-tight">
            {mode === "create" ? "New Task" : "Task Details"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-hover-subtle)]"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="modal-card-title"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Title
            </label>
            <input
              id="modal-card-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title"
              required
              autoFocus
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div>
            <label
              htmlFor="modal-card-details"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Details
            </label>
            <textarea
              id="modal-card-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Add clear context or acceptance notes"
              rows={3}
              className="w-full resize-none rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed focus:outline-2 focus:outline-[var(--accent-primary)]"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-card-assignee"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Responsible Person
              </label>
              <div className="flex items-center gap-2">
                <PortraitAvatar name={assignee || "Unassigned"} size="md" />
                <select
                  id="modal-card-assignee"
                  value={assignee || "Unassigned"}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-2 focus:outline-[var(--accent-primary)]"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="Unassigned">Unassigned</option>
                  {teamNames.filter((name) => name !== "Unassigned").map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="modal-card-column"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Column
              </label>
              <select
                id="modal-card-column"
                value={targetColumnId}
                onChange={(e) => setTargetColumnId(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm font-medium focus:outline-2 focus:outline-[var(--accent-primary)]"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                {columns.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label htmlFor="modal-card-priority" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Priority
              <select id="modal-card-priority" value={priority} onChange={(e) => setPriority(e.target.value as NonNullable<Card["priority"]>)} className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm font-medium" style={{ backgroundColor: "var(--bg-input)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}><option>Low</option><option>Medium</option><option>High</option></select>
            </label>
            <label htmlFor="modal-card-due-date" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Due date
              <input id="modal-card-due-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm" style={{ backgroundColor: "var(--bg-input)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label htmlFor="modal-card-labels" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Labels
              <input id="modal-card-labels" type="text" value={labels} onChange={(e) => setLabels(e.target.value)} placeholder="Design, frontend" className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm" style={{ backgroundColor: "var(--bg-input)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} />
            </label>
            {projects.length > 0 && <label htmlFor="modal-card-project" className="block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Project
              <select id="modal-card-project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className="mt-1.5 w-full rounded-xl border px-3 py-2 text-sm" style={{ backgroundColor: "var(--bg-input)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}><option value="">No project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
            </label>}
          </div>

          {teamNames.length > 0 && (
            <div>
              <span
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                Assign to
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {teamNames.map((name) => {
                  const accent = ACCENT_VARS[getAssigneeAccent(name)];
                  const selected = assignee.trim() === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setAssignee(name)}
                      className="flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left text-xs font-medium transition-all"
                      style={
                        selected
                          ? {
                              backgroundColor: accent.soft,
                              borderColor: accent.color,
                              color: accent.color,
                            }
                          : {
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }
                      }
                    >
                      <PortraitAvatar name={name} size="sm" />
                      <span className="truncate">{name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div
            className="flex items-center justify-between border-t pt-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {mode === "edit" && onDelete ? (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors hover:bg-[var(--accent-secondary-soft)]"
                style={{ color: "var(--accent-secondary)" }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete task</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border px-4 py-2 text-xs font-semibold transition-colors hover:bg-[var(--bg-hover-subtle)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition-opacity hover:opacity-90"
                style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-on)" }}
              >
                {mode === "create" ? "Create task" : "Save changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

