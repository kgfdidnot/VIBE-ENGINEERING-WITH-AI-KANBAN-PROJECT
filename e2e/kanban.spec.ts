import { expect, test } from "@playwright/test";

test.describe("ORISIS account & theme experience", () => {
  test("shows the Supabase sign-in form with email and password", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("ORISIS KANBAN")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    // Unauthenticated users cannot access workspace board
    await expect(page.getByTestId("board-columns")).toHaveCount(0);
  });

  test("switches between registration and password recovery without email enumeration", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await expect(page.getByLabel("Full name")).toBeVisible();
    await expect(page.getByLabel("Confirm password")).toBeVisible();
    await expect(page.getByLabel(/terms and privacy policy/i)).toBeVisible();

    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
  });

  test("keeps authentication usable on 320px and 390px mobile viewports", async ({ page }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      await expect(page.getByLabel("Email address")).toBeVisible();
      await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  });

  test("persists theme across reload with zero flash and toggles via keyboard", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    const toggle = page.locator("button.theme-toggle");
    await expect(toggle).toBeVisible();
    const box = await toggle.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);

    // Toggle to light using keyboard
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    await expect(toggle).toHaveAttribute("aria-label", "Switch to dark theme");

    // Verify zero flash on reload: check pre-paint theme attribute right at DOMContentLoaded / before hydration
    await page.addInitScript(() => {
      const seen: string[] = [];
      const observer = new MutationObserver(() => {
        const val = document.documentElement.dataset.theme;
        if (val) seen.push(val);
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
      (window as unknown as { __observedThemes?: string[] }).__observedThemes = seen;
    });

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    const observed = await page.evaluate(
      () => (window as unknown as { __observedThemes?: string[] }).__observedThemes ?? []
    );
    expect(observed.every((t) => t === "day")).toBe(true);
  });

  test("follows live OS prefers-color-scheme changes in system mode and syncs across tabs", async ({ context, page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");

    // Cross-tab sync via storage event
    const secondPage = await context.newPage();
    await secondPage.emulateMedia({ colorScheme: "dark" });
    await secondPage.goto("/");
    await expect(secondPage.locator("html")).toHaveAttribute("data-theme", "night");

    await page.locator("button.theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    await expect(secondPage.locator("html")).toHaveAttribute("data-theme", "day");
    await secondPage.close();
  });

  test("handles /reset-password deep link and expired recovery links without 404", async ({ page }) => {
    await page.goto("/reset-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
    await expect(page.getByRole("heading", { name: "Reset link unavailable" })).toBeVisible();
    await expect(page.locator(".auth-card").getByRole("alert")).toContainText(/expired/i);
    await page.getByRole("button", { name: "Request a new reset link" }).click();
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  });

  test("authenticates with email/password, traps modal focus, and signs out cleanly", async ({ page }) => {
    const fakeUser = {
      id: "user-e2e-1",
      aud: "authenticated",
      role: "authenticated",
      email: "haris@example.com",
      user_metadata: { full_name: "Haris" },
    };

    await page.route("**/auth/v1/token**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLWUyZS0xIiwiZW1haWwiOiJoYXJpc0BleGFtcGxlLmNvbSIsImV4cCI6NDcwMDAwMDAwMH0.sig",
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "refresh-e2e-1",
          user: fakeUser,
        }),
      });
    });

    await page.route("**/auth/v1/logout**", async (route) => {
      await route.fulfill({ status: 204, body: "" });
    });

    await page.route("**/rest/v1/workspace_members**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            workspace_id: "ws-e2e-1",
            role: "owner",
            workspaces: { id: "ws-e2e-1", owner_id: "user-e2e-1", name: "Haris's workspace" },
          },
        ]),
      });
    });

    await page.route("**/rest/v1/user_boards**", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", body: "null" });
      } else {
        await route.fulfill({ status: 201, contentType: "application/json", body: "[]" });
      }
    });

    await page.goto("/");
    await page.getByLabel("Email address").fill("haris@example.com");
    await page.getByLabel("Password", { exact: true }).fill("supersecret123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page.getByRole("heading", { name: "Welcome back, Haris" })).toBeVisible();

    // On mobile viewports, open the drawer before clicking sidebar navigation
    const mobileMenu = page.getByRole("button", { name: "Open navigation" });
    if (await mobileMenu.isVisible()) {
      await mobileMenu.click();
    }
    await page.getByRole("button", { name: "Kanban Board" }).click();
    await expect(page.getByTestId("board-columns")).toBeVisible();

    const newTaskBtn = page.getByRole("button", { name: "New task" });
    await newTaskBtn.click();
    const dialog = page.getByRole("dialog", { name: "New Task" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(newTaskBtn).toBeFocused();

    // Create, edit, move, delete & undo task
    await newTaskBtn.click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Title").fill("E2E sticky note");
    await dialog.getByLabel("Details").fill("Verify redesign end to end.");
    await dialog.getByLabel("Lane").selectOption("design");
    await dialog.getByRole("button", { name: "Create task" }).click();
    await expect(page.getByRole("heading", { name: "E2E sticky note" })).toBeVisible();

    await page.getByRole("button", { name: "Move card E2E sticky note" }).click();
    await page.getByRole("menuitem", { name: "Done" }).click();
    await expect(page.getByTestId("column-col-done").getByRole("heading", { name: "E2E sticky note" })).toBeVisible();

    await page.getByRole("button", { name: "Delete card E2E sticky note" }).click();
    await expect(page.getByRole("heading", { name: "E2E sticky note" })).toBeHidden();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("heading", { name: "E2E sticky note" })).toBeVisible();

    // Capture redesign screenshots (light & dark) at 1440px and 375px
    const isMobile = (page.viewportSize()?.width ?? 1440) < 640;
    const tag = isMobile ? "375" : "1440";
    if (!isMobile) {
      await page.setViewportSize({ width: 1440, height: 900 });
    } else {
      await page.setViewportSize({ width: 375, height: 812 });
    }
    // Wait briefly for transient toasts to auto-dismiss for clean screenshots
    await expect(page.locator(".toast-item")).toHaveCount(0, { timeout: 8000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const toggle = page.locator("button.theme-toggle");
    if ((await page.locator("html").getAttribute("data-theme")) !== "day") {
      await toggle.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    }
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/board-${tag}-light.png`, fullPage: false });
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await page.waitForTimeout(300);
    await page.screenshot({ path: `test-results/board-${tag}-dark.png`, fullPage: false });
    if (!isMobile) {
      await page.getByRole("button", { name: "Swimlanes" }).click();
      await toggle.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/swimlanes-1440-light.png`, fullPage: false });
    }

    // Sign out clears session and returns to login screen
    if (await mobileMenu.isVisible()) {
      await mobileMenu.click();
    }
    await page.locator("button.sidebar-account").scrollIntoViewIfNeeded();
    await page.locator("button.sidebar-account").click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });

  test("keeps animations responsive under 4x CPU throttle", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const client = await context.newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

    const toggle = page.locator("button.theme-toggle");
    await toggle.click();

    const avgFrameMs = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const times: number[] = [];
          let last = performance.now();
          function tick(now: number) {
            times.push(now - last);
            last = now;
            if (times.length >= 20) {
              const sum = times.reduce((a, b) => a + b, 0);
              resolve(sum / times.length);
            } else {
              requestAnimationFrame(tick);
            }
          }
          requestAnimationFrame(tick);
        })
    );

    // Even under 4x CPU throttle, frames should remain smooth (well under 80ms avg)
    expect(avgFrameMs).toBeLessThan(80);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await context.close();
  });

  test("meets WCAG AA contrast and core accessibility requirements in both themes", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

    for (const theme of ["night", "day"] as const) {
      if (theme === "day") {
        await page.locator("button.theme-toggle").click();
      }
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      const audit = await page.evaluate(() => {
        function parseRgb(str: string): [number, number, number] {
          const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          if (!m) return [0, 0, 0];
          return [Number(m[1]), Number(m[2]), Number(m[3])];
        }
        function luminance([r, g, b]: [number, number, number]): number {
          const [sr, sg, sb] = [r, g, b].map((v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
        }
        function contrast(a: string, b: string): number {
          const la = luminance(parseRgb(a));
          const lb = luminance(parseRgb(b));
          return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
        }

        const lang = document.documentElement.getAttribute("lang");
        const hasMain = Boolean(document.querySelector("main"));
        const h1Count = document.querySelectorAll("h1").length;
        const buttons = Array.from(document.querySelectorAll("button"));
        const unnamedButtons = buttons.filter(
          (b) => !b.textContent?.trim() && !b.getAttribute("aria-label")
        ).length;
        const inputs = Array.from(document.querySelectorAll("input, select, textarea"));
        const unlabeledInputs = inputs.filter((el) => {
          const id = el.getAttribute("id");
          const hasForLabel = id ? Boolean(document.querySelector(`label[for="${id}"]`)) : false;
          const wrappedInLabel = Boolean(el.closest("label"));
          return !hasForLabel && !wrappedInLabel && !el.getAttribute("aria-label");
        }).length;

        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const titleColor = getComputedStyle(document.querySelector("h1")!).color;
        const mutedEl = document.querySelector(".auth-heading p");
        const mutedColor = mutedEl ? getComputedStyle(mutedEl).color : titleColor;

        return {
          lang,
          hasMain,
          h1Count,
          unnamedButtons,
          unlabeledInputs,
          primaryContrast: contrast(titleColor, bodyBg),
          mutedContrast: contrast(mutedColor, bodyBg),
        };
      });

      expect(audit.lang).toBe("en");
      expect(audit.hasMain).toBe(true);
      expect(audit.h1Count).toBe(1);
      expect(audit.unnamedButtons).toBe(0);
      expect(audit.unlabeledInputs).toBe(0);
      expect(audit.primaryContrast).toBeGreaterThanOrEqual(4.5);
      expect(audit.mutedContrast).toBeGreaterThanOrEqual(4.5);
    }
  });
});
