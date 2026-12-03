import { expect, test } from "./test";

test("a participant can return home and reopen their submitted answers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("isms-locale", "en"));
  const content = {
    title: "Workplace survey",
    description: "",
    questions: [
      {
        id: "q",
        type: "text",
        text: "Your feedback",
        required: true,
        points: 0,
        options: [],
      },
    ],
  };
  const submission = {
    locale: "en",
    submittedAt: "2026-12-01T10:00:00Z",
    score: 0,
    maximum: 0,
    receiptState: "accepted",
    results: [
      {
        questionId: "q",
        answer: "My saved feedback",
        earned: 0,
        correct: null,
        correctAnswers: [],
        feedback: "",
      },
    ],
  };
  await page.route("**/api/**", (route) => {
    const { pathname } = new URL(route.request().url());
    const responses: Record<string, unknown> = {
      "/api/forms/survey": {
        id: "survey",
        status: "published",
        locale: "en",
        languages: ["en"],
        content,
        submission: null,
      },
      "/api/forms/survey/responses": submission,
      "/api/forms/history/me": [
        {
          id: "survey",
          title: content.title,
          submittedAt: submission.submittedAt,
        },
      ],
      "/api/forms/history/me/survey": { content, submission },
    };
    return route.fulfill({ json: responses[pathname] ?? {} });
  });
  await page.goto("/forms/survey");
  await page
    .getByRole("textbox", { name: "Your feedback" })
    .fill("My saved feedback");
  await page.getByRole("button", { name: "Submit my answers" }).click();
  for (const position of ["top", "bottom"]) {
    const actions = page.locator(
      `.form-completion-actions[data-position="${position}"]`,
    );
    const home = actions.getByRole("link", { name: "Back to home" });
    await expect(home).toHaveAttribute("href", "/");
    await expect(
      actions.getByRole("link", { name: "My questionnaire answers" }),
    ).toHaveAttribute("href", "/profile/questionnaires");
    expect((await home.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  const bottomActions = page.locator(
    '.form-completion-actions[data-position="bottom"]',
  );
  await expect(
    bottomActions.getByRole("link", { name: "Back to home" }),
  ).toBeFocused();
  await bottomActions
    .getByRole("link", { name: "My questionnaire answers" })
    .click();
  await page.getByRole("button", { name: "Workplace survey" }).click();
  await expect(page.getByText("My saved feedback")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Submit my answers" }),
  ).toHaveCount(0);
});
