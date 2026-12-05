import { expect, test } from "@playwright/test";

test.describe("ORISIS Kanban Board", () => {
  test("loads with dummy data across five columns and supports Day/Night theme switching", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "ORISIS" })).toBeVisible();
    await expect(page.getByText("9 tasks")).toBeVisible();

    const columns = [
      "col-backlog",
      "col-todo",
      "col-progress",
      "col-review",
      "col-done",
    ];
    for (const colId of columns) {
      await expect(page.getByTestId(`column-${colId}`)).toBeVisible();
    }

    await expect(page.getByText("Define Q4 onboarding metrics")).toBeVisible();
    await expect(page.getByText("Maya Lin").first()).toBeVisible();

    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(243, 246, 252)"
    );

    await page.getByRole("button", { name: "Night", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(8, 13, 26)"
    );

    await page.getByRole("button", { name: "Day", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(243, 246, 252)"
    );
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

  test("adds a card, cancels adding a card, updates task counts, and deletes a card", async ({
    page,
  }) => {
    await page.goto("/");

    const doneCol = page.getByTestId("column-col-done");
    await doneCol.getByRole("button", { name: "Add card to Done" }).click();
    await doneCol
      .getByRole("textbox", { name: "Card title" })
      .fill("Should not be added");
    await doneCol.getByRole("button", { name: "Cancel" }).click();
    await expect(doneCol.getByText("Should not be added")).toBeHidden();

    await doneCol.getByRole("button", { name: "Add card to Done" }).click();
    await doneCol
      .getByRole("textbox", { name: "Card title" })
      .fill("Publish release notes");
    await doneCol
      .getByRole("textbox", { name: "Card details" })
      .fill("Share changelog with stakeholders.");
    await doneCol
      .getByRole("textbox", { name: "Responsible person" })
      .fill("Nadia Cho");
    await doneCol.getByRole("button", { name: "Add card" }).click();

    await expect(page.getByText("10 tasks")).toBeVisible();
    await expect(doneCol.getByText("Publish release notes")).toBeVisible();
    await expect(
      doneCol.getByText("Share changelog with stakeholders.")
    ).toBeVisible();
    await expect(doneCol.getByText("Nadia Cho")).toBeVisible();

    await doneCol
      .getByRole("button", { name: "Delete card Publish release notes" })
      .click();
    await expect(doneCol.getByText("Publish release notes")).toBeHidden();
    await expect(page.getByText("9 tasks")).toBeVisible();
  });

  test("drags a card across columns and reorders cards within a column", async ({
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
    await page.mouse.move(box1!.x + box1!.width / 2, box1!.y + box1!.height / 2 + 12, { steps: 3 });
    await page.mouse.move(box2!.x + box2!.width / 2, box2!.y + box2!.height / 2 + 10, { steps: 12 });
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

    await page.mouse.move(movedBox2!.x + movedBox2!.width / 2, movedBox2!.y + movedBox2!.height / 2);
    await page.mouse.down();
    await page.mouse.move(movedBox2!.x + movedBox2!.width / 2 + 12, movedBox2!.y + movedBox2!.height / 2, { steps: 3 });
    await page.mouse.move(box3!.x + box3!.width / 2, box3!.y + box3!.height / 2, { steps: 15 });
    await page.mouse.up();

    await expect(
      todoCol.getByText("Audit mobile breakpoint spacing")
    ).toBeVisible();
    await expect(
      backlogCol.getByText("Audit mobile breakpoint spacing")
    ).toBeHidden();

    // Empty In Review and drop card-1 into empty column
    await reviewCol
      .getByRole("button", {
        name: "Delete card Review accessibility focus rings",
      })
      .click();
    await expect(reviewCol.getByText("Drop a card here")).toBeVisible();

    const remainingBox1 = await backlogCol.getByTestId("card-card-1").boundingBox();
    const reviewBox = await reviewCol.boundingBox();
    expect(remainingBox1).not.toBeNull();
    expect(reviewBox).not.toBeNull();

    await page.mouse.move(
      remainingBox1!.x + remainingBox1!.width / 2,
      remainingBox1!.y + remainingBox1!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      remainingBox1!.x + remainingBox1!.width / 2 + 12,
      remainingBox1!.y + remainingBox1!.height / 2,
      { steps: 3 }
    );
    await page.mouse.move(
      reviewBox!.x + reviewBox!.width / 2,
      reviewBox!.y + reviewBox!.height / 2,
      { steps: 15 }
    );
    await page.mouse.up();

    await expect(
      reviewCol.getByText("Define Q4 onboarding metrics")
    ).toBeVisible();
    await expect(backlogCol.getByText("Drop a card here")).toBeVisible();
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
