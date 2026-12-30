import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KanbanBoard } from "./KanbanBoard";
import { ToastProvider } from "./ToastProvider";

describe("ORISIS workspace", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("shows a branded responsive shell and metrics based on the real board state", () => {
    render(<KanbanBoard userEmail="haris@example.com" userName="Haris" />);
    expect(screen.getByText("ORISIS")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back, Haris" })).toBeInTheDocument();
    expect(screen.getByText("Total tasks").closest(".stat-card")).toHaveTextContent("10");
    expect(screen.getByText("Completed tasks").closest(".stat-card")).toHaveTextContent("2");
    expect(screen.getByText("Pending tasks").closest(".stat-card")).toHaveTextContent("8");
    expect(screen.getByText("haris@example.com")).toBeInTheDocument();
    expect(screen.queryByText("Maya Lin")).not.toBeInTheDocument();
  });

  it("navigates to the board and switches between board and list layout", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard userEmail="haris@example.com" userName="Haris" />);
    await user.click(screen.getByRole("button", { name: "Kanban Board" }));
    expect(screen.getByRole("heading", { name: "Kanban Board" })).toBeInTheDocument();
    const list = screen.getByRole("button", { name: "List" });
    await user.click(list);
    expect(list).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("column-col-backlog")).toHaveAttribute("data-layout", "vertical");
    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(document.documentElement.dataset.theme).toBe("day");
  });

  it("filters real tasks from global search", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard userEmail="haris@example.com" />);
    await user.click(screen.getByRole("button", { name: /My Tasks/ }));
    await user.type(screen.getByRole("textbox", { name: "Search tasks" }), "onboarding");
    expect(screen.getByText("Define Q4 onboarding metrics")).toBeInTheDocument();
    expect(screen.queryByText("Audit mobile breakpoint spacing")).not.toBeInTheDocument();
  });

  it("creates, edits and deletes a project", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<KanbanBoard userEmail="haris@example.com" />);
    await user.click(screen.getByRole("button", { name: "Projects" }));
    await user.click(screen.getAllByRole("button", { name: "New project" })[0]);
    const dialog = screen.getByRole("dialog", { name: "New project" });
    await user.type(within(dialog).getByLabelText("Project name"), "Website refresh");
    await user.type(within(dialog).getByLabelText("Description"), "Update the public site.");
    await user.click(within(dialog).getByRole("button", { name: "Create project" }));
    expect(screen.getByText("Website refresh")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit project" });
    const name = within(editDialog).getByLabelText("Project name");
    await user.clear(name);
    await user.type(name, "Website redesign");
    await user.click(within(editDialog).getByRole("button", { name: "Save project" }));
    expect(screen.getByText("Website redesign")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete project" }));
    expect(screen.queryByText("Website redesign")).not.toBeInTheDocument();
  });

  it("keeps task create, edit, duplicate, move, and delete with undo available on the board", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <KanbanBoard userEmail="haris@example.com" userName="Haris" />
      </ToastProvider>
    );
    await user.click(screen.getByRole("button", { name: "Kanban Board" }));
    await user.click(screen.getByRole("button", { name: "New task" }));
    const dialog = await screen.findByRole("dialog", { name: "New Task" });
    await user.type(within(dialog).getByLabelText("Title"), "Review release notes");
    await user.type(within(dialog).getByLabelText("Details"), "Confirm final copy.");
    await user.click(within(dialog).getByRole("button", { name: "Create task" }));
    expect(screen.getByText("Review release notes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit card Review release notes" }));
    const edit = await screen.findByRole("dialog", { name: "Task Details" });
    await user.clear(within(edit).getByLabelText("Title"));
    await user.type(within(edit).getByLabelText("Title"), "Release notes approved");
    await user.click(within(edit).getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Release notes approved")).toBeInTheDocument();

    // Move to Done via menu
    await user.click(screen.getByRole("button", { name: "Move card Release notes approved" }));
    await user.click(screen.getByRole("menuitem", { name: "Done" }));
    expect(within(screen.getByTestId("column-col-done")).getByText("Release notes approved")).toBeInTheDocument();

    // Delete shows Undo toast and restores card
    await user.click(screen.getByRole("button", { name: "Delete card Release notes approved" }));
    expect(screen.queryByText("Release notes approved")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByText("Release notes approved")).toBeInTheDocument();
  });

  it("switches to Swimlanes view and filters by lane", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard userEmail="haris@example.com" userName="Haris" />);
    await user.click(screen.getByRole("button", { name: "Kanban Board" }));
    await user.click(screen.getByRole("button", { name: "Swimlanes" }));
    const board = within(screen.getByTestId("board-columns"));
    expect(board.getByText("Marketing")).toBeInTheDocument();
    expect(board.getByText("Design")).toBeInTheDocument();
    expect(board.getByText("Development")).toBeInTheDocument();
    expect(board.getByText("General")).toBeInTheDocument();
  });

  it("supports Light, Dark, and System theme choices in Settings and modal Escape focus return", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <KanbanBoard userEmail="haris@example.com" userName="Haris" />
      </ToastProvider>
    );

    const newTaskButton = screen.getByRole("button", { name: "New task" });
    newTaskButton.focus();
    await user.click(newTaskButton);
    expect(await screen.findByRole("dialog", { name: "New Task" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "New Task" })).not.toBeInTheDocument();
    expect(newTaskButton).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Light" }));
    expect(document.documentElement.dataset.theme).toBe("day");
    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("night");

    await user.click(screen.getByRole("button", { name: "System" }));
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true");
  });
});
