import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origin = process.env.FORMS_TEST_URL || "http://127.0.0.1:3102";
const template = JSON.parse(
  await readFile(
    new URL(
      "../apps/web/app/forms/classification-template.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const browser = await chromium.launch({ channel: "msedge", headless: true });
const context = await browser.newContext({ locale: "fr-FR" });
let form;
let role = "moderator";
let submitted;
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.route("**/api/**", async (route) => {
  const url = new URL(route.request().url());
  const path = url.pathname;
  let value = {};
  if (path === "/api/me")
    value = {
      username: "person@example.test",
      displayName: "Test user",
      isAdmin: false,
      isModerator: role === "moderator",
      locale: "fr",
    };
  else if (path === "/api/branding")
    value = { title: "ISMS Portal", logoDataUrl: null };
  else if (path === "/api/admin/forms/translation-config")
    value = { configured: false, region: "" };
  else if (path === "/api/admin/forms" && route.request().method() === "GET")
    value = form
      ? [{ id: form.id, title: form.content.title, status: form.status }]
      : [];
  else if (path === "/api/admin/forms" && route.request().method() === "POST") {
    form = {
      ...route.request().postDataJSON(),
      id: "00000000-0000-0000-0000-000000000001",
      revision: 1,
      status: "draft",
    };
    value = form;
  } else if (path.endsWith("/publish")) {
    form.status = "published";
    form.revision++;
    value = form;
  } else if (path === "/api/forms/00000000-0000-0000-0000-000000000001") {
    const c = structuredClone(form.content);
    for (const q of c.questions) {
      delete q.correct;
      delete q.success;
      delete q.error;
    }
    value = {
      ...form,
      content: c,
      translations: undefined,
      recipients: undefined,
      locale: "fr",
      submission: null,
    };
  } else if (path.endsWith("/responses")) {
    submitted = route.request().postDataJSON();
    value = {
      username: "person@example.test",
      locale: "fr",
      submittedAt: new Date().toISOString(),
      score: 9,
      maximum: 10,
      results: form.content.questions.map((q, i) => ({
        questionId: q.id,
        answer: submitted.answers[q.id],
        earned: i ? 1 : 0,
        correct: Boolean(i),
        correctAnswers: q.correct,
        feedback: i ? q.success : q.error,
      })),
    };
  }
  await route.fulfill({ json: value });
});
try {
  await page.goto(`${origin}/forms`);
  await page
    .getByRole("button", { name: "Classification — English (10 questions)" })
    .click();
  assert.equal(await page.getByRole("combobox").first().inputValue(), "en");
  assert.equal(
    await page
      .locator('.form-option-editor input[type="radio"]:checked')
      .count(),
    10,
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Classification — Français (10 questions)" })
    .click();
  assert.equal(
    await page.locator('.form-option-editor input[type="radio"]').count(),
    40,
  );
  assert.equal(
    await page
      .locator('.form-option-editor input[type="radio"]:checked')
      .count(),
    10,
  );
  assert.equal(
    await page.getByLabel("Obligatoire", { exact: true }).count(),
    10,
  );
  for (const control of await page
    .getByLabel("Obligatoire", { exact: true })
    .all())
    assert.equal(await control.isChecked(), true);
  for (const control of await page.getByLabel("Points", { exact: true }).all())
    assert.equal(await control.inputValue(), "1");
  await page.getByRole("button", { name: "Aperçu", exact: true }).click();
  assert.equal(
    await page
      .locator(
        'section.form-card section.form-card input[type="radio"]:checked',
      )
      .count(),
    0,
  );
  await page
    .getByLabel("Ou ajouter un ou plusieurs e-mails", { exact: false })
    .fill("person@example.test");
  await page
    .getByRole("button", { name: "Ajouter les destinataires", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Enregistrer le brouillon", exact: true })
    .click();
  await page.getByText("Questionnaire enregistré.", { exact: true }).waitFor();
  assert.equal(form.content.questions.length, 10);
  assert.equal(
    form.content.questions.reduce((sum, q) => sum + q.points, 0),
    10,
  );
  assert.deepEqual(form.languages, ["fr"]);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);
  const buttonStyle = await page
    .getByRole("button", { name: "Enregistrer le brouillon", exact: true })
    .evaluate((element) => ({
      background: getComputedStyle(element).backgroundColor,
      radius: getComputedStyle(element).borderRadius,
    }));
  assert.deepEqual(buttonStyle, {
    background: "rgb(8, 102, 217)",
    radius: "8px",
  });
  await mkdir(new URL("../test-results/forms/", import.meta.url), {
    recursive: true,
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: new URL(
      "../test-results/forms/editor.png",
      import.meta.url,
    ).pathname.replace(/^\/([A-Z]:)/, "$1"),
    fullPage: false,
  });
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await page
    .getByText("Publié. Vous pouvez envoyer les invitations.", { exact: true })
    .waitFor();
  role = "reader";
  await page.goto(`${origin}/forms/${form.id}`);
  await page
    .getByRole("button", { name: "Envoyer mes réponses", exact: true })
    .waitFor();
  assert.equal(await page.locator('input[type="radio"]:checked').count(), 0);
  assert.equal(
    await page.getByText("Réponse attendue :", { exact: false }).count(),
    0,
  );
  for (const [i, q] of template.content.questions.entries()) {
    await page
      .locator(
        `input[name="${q.id}"][value="${i ? q.correct[0] : q.options[0].id}"]`,
      )
      .check();
  }
  await page
    .getByRole("button", { name: "Envoyer mes réponses", exact: true })
    .click();
  await page
    .getByText("Réponse enregistrée. Score : 9 / 10", { exact: false })
    .waitFor();
  assert.equal(Object.keys(submitted.answers).length, 10);
  assert.equal(
    await page.getByText("Réponse attendue :", { exact: false }).count(),
    1,
  );
  await page.screenshot({
    path: new URL(
      "../test-results/forms/response.png",
      import.meta.url,
    ).pathname.replace(/^\/([A-Z]:)/, "$1"),
    fullPage: false,
  });
  await page.goto(`${origin}/forms`);
  await page.getByRole("heading", { name: "Accès réservé" }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Nouveau formulaire" }).count(),
    0,
  );
  assert.deepEqual(errors, []);
  process.stdout.write(
    "PASS: 10 scored required questions, correct-choice flags, separate language template, preview, publication, participant submission/feedback and restricted management UI. API requests mocked; no email sent.\n",
  );
} finally {
  await browser.close();
}
