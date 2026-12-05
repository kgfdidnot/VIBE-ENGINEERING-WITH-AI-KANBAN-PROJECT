import { expect, test } from "@playwright/test";

test.describe("ORISIS Kanban Board", () => {
  test("loads with dummy data, switches Day/Night modes, palettes, and Vertical/Horizontal layouts", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "ORISIS" })).toBeVisible();
    await expect(page.getByText("10 tasks")).toBeVisible();
    await expect(page.getByText("20% done")).toBeVisible();

    const backlogCol = page.getByTestId("column-col-backlog");
    const todoCol = page.getByTestId("column-col-todo");
    await expect(backlogCol).toBeVisible();
    await expect(todoCol).toBeVisible();

    // Horizontal layout places columns side-by-side on desktop
    const hBacklog = await backlogCol.boundingBox();
    const hTodo = await todoCol.boundingBox();
    expect(hBacklog).not.toBeNull();
    expect(hTodo).not.toBeNull();
    expect(hTodo!.x).toBeGreaterThan(hBacklog!.x);

    // Switch to Vertical layout stacks columns vertically
    await page.getByRole("button", { name: "Vertical" }).click();
    await expect(backlogCol).toHaveAttribute("data-layout", "vertical");
    const vBacklog = await backlogCol.boundingBox();
    const vTodo = await todoCol.boundingBox();
    expect(vBacklog).not.toBeNull();
    expect(vTodo).not.toBeNull();
    expect(vTodo!.y).toBeGreaterThan(vBacklog!.y);

    // Switch back to Horizontal layout
    await page.getByRole("button", { name: "Horizontal" }).click();
    await expect(backlogCol).toHaveAttribute("data-layout", "horizontal");

    // Theme & palette switches
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(240, 244, 250)"
    );

    await page.getByRole("button", { name: "Palette Emerald" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-palette", "emerald");

    await page.getByRole("button", { name: "Palette Violet" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-palette", "violet");

    await page.getByRole("button", { name: "Night", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(7, 11, 20)"
    );

    await page.getByRole("button", { name: "Day", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
  });

  test("renames a column, cancels rename with Escape, and ignores blank titles", async ({
    page,
  }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Rename column To Do" }).click();
    const titleInput = page.getByRole("textbox", { name: "Column title" });
    await titleInput.fill("Ready");
    await titleInput.press("Enter");
    await expect(page.getByRole("heading", { name: "Ready" })).toBeVisible();

    await page.getByRole("button", { name: "Rename column Ready" }).click();
    await page.getByRole("textbox", { name: "Column title" }).fill("Ignored");
    await page.getByRole("textbox", { name: "Column title" }).press("Escape");
    await expect(page.getByRole("heading", { name: "Ready" })).toBeVisible();

    await page.getByRole("button", { name: "Rename column Ready" }).click();
    await page.getByRole("textbox", { name: "Column title" }).fill("   ");
    await page.getByRole("textbox", { name: "Column title" }).press("Enter");
    await expect(page.getByRole("heading", { name: "Ready" })).toBeVisible();
  });

  test("creates tasks via New task modal with portraits, edits via Task Details modal, and deletes", async ({
    page,
  }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "New task" }).click();
    const createDialog = page.getByRole("dialog", { name: "New Task" });
    await createDialog.getByLabel("Title").fill("Ship stakeholder deck");
    await createDialog
      .getByLabel("Details")
      .fill("Summarize Q4 milestones and metrics.");
    await createDialog.getByRole("button", { name: "Marcus Cole" }).click();
    await createDialog.getByLabel("Column").selectOption("col-done");
    await createDialog.getByRole("button", { name: "Create task" }).click();

    const doneCol = page.getByTestId("column-col-done");
    await expect(doneCol.getByText("Ship stakeholder deck")).toBeVisible();
    await expect(page.getByText("11 tasks")).toBeVisible();

    await doneCol
      .getByRole("button", { name: "Edit card Ship stakeholder deck" })
      .click();
    const editDialog = page.getByRole("dialog", { name: "Task Details" });
    await editDialog.getByLabel("Title").fill("Ship Q4 executive deck");
    await editDialog.getByLabel("Column").selectOption("col-review");
    await editDialog.getByRole("button", { name: "Save changes" }).click();

    const reviewCol = page.getByTestId("column-col-review");
    await expect(reviewCol.getByText("Ship Q4 executive deck")).toBeVisible();
    await expect(doneCol.getByText("Ship stakeholder deck")).toBeHidden();

    await reviewCol
      .getByRole("button", { name: "Delete card Ship Q4 executive deck" })
      .click();
    await expect(reviewCol.getByText("Ship Q4 executive deck")).toBeHidden();
    await expect(page.getByText("10 tasks")).toBeVisible();
  });

  test("spotlights team member portrait cards from header bar", async ({
    page,
  }) => {
    await page.goto("/");

    const spotlightBtn = page.getByRole("button", {
      name: "Spotlight Maya Lin (2)",
    });
    await spotlightBtn.click();
    await expect(spotlightBtn).toHaveAttribute("aria-pressed", "true");

    await expect(page.getByTestId("card-card-1")).toHaveCSS("opacity", "1");
    await expect(page.getByTestId("card-card-2")).toHaveCSS("opacity", "0.42");

    await spotlightBtn.click();
    await expect(page.getByTestId("card-card-2")).toHaveCSS("opacity", "1");
  });

  test("drags a card across columns and supports drag-and-drop in Vertical layout", async ({
    page,
  }) => {
    await page.goto("/");

    const backlogCol = page.getByTestId("column-col-backlog");
    const todoCol = page.getByTestId("column-col-todo");
    const reviewCol = page.getByTestId("column-col-review");

    // Reorder within Backlog: drag card-1 down onto card-2
    const card1 = backlogCol.getByTestId("card-card-1");
    const card2 = backlogCol.getByTestId("card-card-2");
    const box1 = await card1.boundingBox();
    const box2 = await card2.boundingBox();
    expect(box1).not.toBeNull();
    expect(box2).not.toBeNull();

    await page.mouse.move(box1!.x + box1!.width / 2, box1!.y + box1!.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box1!.x + box1!.width / 2,
      box1!.y + box1!.height / 2 + 12,
      { steps: 3 }
    );
    await page.mouse.move(
      box2!.x + box2!.width / 2,
      box2!.y + box2!.height / 2 + 10,
      { steps: 12 }
    );
    await page.mouse.up();

    const backlogIds = await backlogCol
      .locator("article[data-testid^='card-']")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-testid")));
    expect(backlogIds).toEqual(["card-card-2", "card-card-1"]);

    // Drag card-2 across to non-empty To Do column over card-3
    const card3 = todoCol.getByTestId("card-card-3");
    const movedBox2 = await card2.boundingBox();
    const box3 = await card3.boundingBox();
    expect(movedBox2).not.toBeNull();
    expect(box3).not.toBeNull();

    await page.mouse.move(
      movedBox2!.x + movedBox2!.width / 2,
      movedBox2!.y + movedBox2!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      movedBox2!.x + movedBox2!.width / 2 + 12,
      movedBox2!.y + movedBox2!.height / 2,
      { steps: 3 }
    );
    await page.mouse.move(box3!.x + box3!.width / 2, box3!.y + box3!.height / 2, {
      steps: 15,
    });
    await page.mouse.up();

    await expect(
      todoCol.getByText("Audit mobile breakpoint spacing")
    ).toBeVisible();

    // Empty In Review and switch to Vertical layout, then drag card-5 from In Progress into In Review
    await reviewCol
      .getByRole("button", {
        name: "Delete card Review accessibility focus rings",
      })
      .click();
    await reviewCol
      .getByRole("button", {
        name: "Delete card Validate keyboard navigation flow",
      })
      .click();
    await expect(reviewCol.getByText("Drop a card here")).toBeVisible();

    await page.getByRole("button", { name: "Vertical" }).click();

    const progressCol = page.getByTestId("column-col-progress");
    const reviewDropTarget = reviewCol.getByText("Drop a card here");
    await reviewDropTarget.scrollIntoViewIfNeeded();

    const card5Box = await progressCol.getByTestId("card-card-5").boundingBox();
    const reviewDropBox = await reviewDropTarget.boundingBox();
    expect(card5Box).not.toBeNull();
    expect(reviewDropBox).not.toBeNull();

    await page.mouse.move(
      card5Box!.x + card5Box!.width / 2,
      card5Box!.y + card5Box!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      card5Box!.x + card5Box!.width / 2,
      card5Box!.y + card5Box!.height / 2 + 14,
      { steps: 3 }
    );
    await page.mouse.move(
      reviewDropBox!.x + reviewDropBox!.width / 2,
      reviewDropBox!.y + reviewDropBox!.height / 2,
      { steps: 18 }
    );
    await page.mouse.up();

    await expect(
      reviewCol.getByText("Build Day and Night tokens")
    ).toBeVisible();
    await expect(
      progressCol.getByText("Build Day and Night tokens")
    ).toBeHidden();
  });

  test("renders cleanly on mobile viewport with no console or page errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "ORISIS" })).toBeVisible();
    await expect(page.getByTestId("column-col-backlog")).toBeVisible();
    await expect(page.getByTestId("column-col-done")).toBeAttached();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);

    await page.getByRole("button", { name: "Night", exact: true }).click();
    await page.getByRole("button", { name: "Day", exact: true }).click();

    expect(errors).toEqual([]);
  });
});
