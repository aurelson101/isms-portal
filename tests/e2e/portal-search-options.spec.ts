import { expect, test } from "./test";

test("search options carry theme and text from home to the explorer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("isms-locale", "en"));
  await page.route("**/api/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/me") {
      return route.fulfill({
        json: {
          displayName: "Reader",
          username: "reader",
          isModerator: false,
          isAdmin: false,
          locale: "en",
          spaces: [],
        },
      });
    }
    if (pathname === "/api/documents") {
      return route.fulfill({
        json: { items: [], page: 1, total: 0, totalPages: 1 },
      });
    }
    return route.fulfill({ json: pathname === "/api/branding" ? {} : [] });
  });
  await page.goto("/");
  const bar = page.locator(".search");
  await bar.getByRole("textbox").fill("Policy");
  await bar.getByRole("button", { name: "Filters", exact: true }).click();
  const options = page.locator("#document-search-options");
  await options
    .getByRole("searchbox", { name: "Theme", exact: true })
    .fill("HR");
  const search = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      url.pathname === "/api/documents" &&
      url.searchParams.get("theme") === "HR" &&
      url.searchParams.get("q") === "Policy"
    );
  });
  await options.getByRole("button", { name: "Apply filters" }).click();
  await search;
  await expect(page).toHaveURL(/\/explorer\?theme=HR&q=Policy/);
  await expect(options).toBeHidden();
  await page.getByRole("button", { name: "Theme: HR", exact: true }).click();
  await expect(page).toHaveURL(/\/explorer\?q=Policy$/);
});
