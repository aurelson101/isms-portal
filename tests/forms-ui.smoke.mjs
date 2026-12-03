import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import ts from "typescript";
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
const context = await browser.newContext({
  locale: "fr-FR",
  timezoneId: "Europe/Paris",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
let role = "moderator",
  form,
  submitted,
  activity = {},
  progressDraft = null,
  previewCalls = 0,
  createCalls = 0,
  updateCalls = 0,
  sendCalls = 0;
const id = "00000000-0000-0000-0000-000000000001";
const makeSubmission = (answers, preview = false) => ({
  username: preview ? "preview" : "person@example.test",
  locale: "fr",
  receiptState: "accepted",
  submittedAt: new Date().toISOString(),
  score: 9,
  maximum: 10,
  results: template.content.questions.map((q, i) => ({
    questionId: q.id,
    answer: answers[q.id],
    earned: i ? 1 : 0,
    correct: Boolean(i),
    correctAnswers: q.correct,
    feedback: i ? q.success : q.error,
  })),
});
const result = () => ({
  responses: submitted ? [submitted] : [],
  deliveries: [],
  activity: activity.openedAt
    ? [{ email: "person@example.test", ...activity }]
    : [],
  stats: {
    recipients: 1,
    sent: 0,
    opened: activity.openedAt ? 1 : 0,
    read: activity.acknowledgedAt ? 1 : 0,
    started: activity.startedAt ? 1 : 0,
    completed: submitted ? 1 : 0,
    completionRate: submitted ? 100 : 0,
    averageScore: submitted ? 90 : null,
    averageSeconds: submitted ? 30 : null,
    questions: [],
  },
});
await page.route("**/api/**", async (route) => {
  const path = new URL(route.request().url()).pathname,
    method = route.request().method();
  let value = {};
  if (path === "/api/me" || path === "/api/admin/check")
    value = {
      username: "person@example.test",
      displayName: "Test user",
      isAdmin: role === "admin",
      isModerator: role === "moderator",
      spaces: [],
      locale: "fr",
      authentication: {
        ssoConnected: false,
        source: "local-admin",
        diagnostics: {},
      },
    };
  else if (path === "/api/admin/forms/recipient-groups")
    value = [
      {
        connectionId: "dc",
        distinguishedName: "CN=Tanger,DC=example,DC=test",
        name: "Tanger",
        email: "tanger@example.test",
      },
    ];
  else if (path === "/api/admin/forms/recipient-group-members")
    value = { emails: ["person@example.test", "other@example.test"], count: 2 };
  else if (path === "/api/admin/forms/recipients")
    value = [
      {
        username: "person",
        displayName: "Élodie Test",
        email: "person@example.test",
      },
      {
        username: "duplicate",
        displayName: "Élodie Test",
        email: "PERSON@example.test",
      },
      {
        username: "other",
        displayName: "Autre Test",
        email: "other@example.test",
      },
      { username: "noemail", displayName: "No email", email: null },
    ];
  else if (path === "/api/branding")
    value = { title: "ISMS Portal", logoDataUrl: null };
  else if (path === "/api/documents") value = [];
  else if (path === "/api/admin/dashboard")
    value = {
      groups: 0,
      rules: 0,
      spaces: 0,
      documents: 0,
      syncErrors: 0,
      attention: { total: 0 },
      recentActivity: [],
    };
  else if (path === "/api/admin/audit") value = { items: [] };
  else if (
    /^\/api\/admin\/(groups|spaces|access-rules|certificates|directory-connections|incident-reports)$/.test(
      path,
    )
  )
    value = [];
  else if (path === "/api/admin/forms" && method === "GET")
    value = form
      ? [{ id, title: form.content.title, status: form.status }]
      : [];
  else if (path === "/api/admin/forms" && method === "POST") {
    createCalls++;
    form = {
      ...route.request().postDataJSON(),
      id,
      slug: "classification-fr-000000000001",
      revision: 1,
      status: "draft",
    };
    value = form;
  } else if (path === "/api/admin/forms/preview") {
    previewCalls++;
    value = makeSubmission(route.request().postDataJSON().answers, true);
  } else if (path === `/api/admin/forms/${id}/reminders`)
    value = { recipients: [], cooldownHours: 24 };
  else if (path === `/api/admin/forms/${id}/comparison`)
    value = [
      {
        id,
        title: "Session de comparaison",
        recipients: 1,
        completed: 1,
        completionRate: 100,
        averageScore: 90,
      },
    ];
  else if (path === `/api/admin/forms/${id}/link`) {
    const body = route.request().postDataJSON();
    form.slug = body.slug;
    form.revision++;
    value = form;
  } else if (path === `/api/admin/forms/${id}/results`) value = result();
  else if (path === `/api/admin/forms/${id}` && method === "GET") value = form;
  else if (path === `/api/admin/forms/${id}` && method === "PUT") {
    updateCalls++;
    form = {
      ...form,
      ...route.request().postDataJSON(),
      revision: form.revision + 1,
    };
    value = form;
  } else if (path.endsWith("/send")) {
    sendCalls++;
    value = result();
  } else if (path === `/api/admin/forms/${id}` && method === "DELETE") {
    form = null;
    value = { deleted: true };
  } else if (path.endsWith("/publish")) {
    form.status = "published";
    form.revision++;
    value = form;
  } else if (path.endsWith("/archive")) {
    form.status = "archived";
    form.scheduleState = "cancelled";
    form.revision++;
    value = form;
  } else if (path.endsWith("/restore")) {
    form.status = "closed";
    form.revision++;
    value = form;
  } else if (path.endsWith("/schedule")) {
    const body = route.request().postDataJSON();
    form.scheduledAt = body.at;
    form.scheduleTimezone = body.timezone;
    form.scheduleState = body.at ? "pending" : "cancelled";
    form.revision++;
    value = form;
  } else if (path.startsWith("/api/forms/") && path.endsWith("/activity")) {
    const event = route.request().postDataJSON().event;
    activity.openedAt ??= new Date().toISOString();
    if (event === "started") activity.startedAt ??= new Date().toISOString();
    if (event === "read") activity.acknowledgedAt ??= new Date().toISOString();
    value = { recorded: true };
  } else if (path.startsWith("/api/forms/") && path.endsWith("/draft")) {
    progressDraft = route.request().postDataJSON();
    value = { saved: true };
  } else if (path.startsWith("/api/forms/") && path.endsWith("/responses")) {
    submitted = makeSubmission(route.request().postDataJSON().answers);
    value = submitted;
  } else if (path.startsWith("/api/forms/")) {
    const content = structuredClone(form.content);
    content.questions.forEach((q) => {
      delete q.correct;
      delete q.success;
      delete q.error;
    });
    value = {
      id,
      status: form.status,
      languages: ["fr"],
      locale: "fr",
      content,
      submission: submitted ?? null,
      saveProgress: form.settings?.saveProgress,
      closesAt: form.settings?.closesAt,
      draftAnswers: progressDraft,
    };
  }
  await route.fulfill({ json: value });
});
async function responsive(name) {
  await mkdir(new URL("../test-results/forms/", import.meta.url), {
    recursive: true,
  });
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
    const dimensions = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    assert.ok(
      dimensions.content <= dimensions.viewport + 1,
      `${name} overflows at ${width}: ${JSON.stringify(dimensions)}`,
    );
    if (width === 375) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: new URL(
          `../test-results/forms/${name}-mobile.png`,
          import.meta.url,
        ).pathname.replace(/^\/([A-Z]:)/, "$1"),
        fullPage: false,
      });
    }
  }
}
async function answerQuestions() {
  for (const [i, q] of template.content.questions.entries())
    await page
      .locator(
        `section.form-card input[name="${q.id}"][value="${i ? q.correct[0] : q.options[0].id}"]`,
      )
      .check();
}
try {
  await page.goto(`${origin}/forms`);
  await page.waitForURL(/\/moderator#moderator-forms$/);
  await page
    .locator("#moderator-navigation")
    .getByRole("link", { name: "Formulaires et questionnaires", exact: true })
    .waitFor();
  await page
    .locator("#moderator-navigation")
    .getByRole("link", { name: "Aide", exact: true })
    .click();
  await page.locator(".forms-inline-help[open]").waitFor();
  await page
    .locator("#moderator-navigation")
    .getByRole("link", { name: "Formulaires et questionnaires", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Example — Classification in English (10 questions)",
    })
    .click();
  assert.equal(
    await page.locator(".forms-workspace select").first().inputValue(),
    "en",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", {
      name: "Exemple — Classification en français (10 questions)",
    })
    .click();
  await page
    .getByLabel("Rechercher dans l’annuaire", { exact: true })
    .fill("  Test  ");
  await page
    .getByLabel("Rechercher dans l’annuaire", { exact: true })
    .press("Enter");
  await page.locator(".forms-recipient-results .form-choice").first().waitFor();
  assert.equal(
    await page.locator(".forms-recipient-results .form-choice").count(),
    2,
  );
  await page
    .getByRole("button", { name: "Ajouter les résultats", exact: true })
    .click();
  assert.equal(
    await page.locator(".forms-recipient-results input:checked").count(),
    2,
  );
  await page
    .locator(".forms-recipient-results .form-choice")
    .filter({ hasText: "other@example.test" })
    .locator("input")
    .uncheck();
  await page
    .getByRole("button", { name: "Voir les membres — Tanger", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ajouter les membres", exact: true })
    .click();
  assert.equal(
    await page.locator(".forms-recipient-results input:checked").count(),
    2,
  );
  await page
    .locator(".forms-recipient-results .form-choice")
    .filter({ hasText: "other@example.test" })
    .locator("input")
    .uncheck();
  await page
    .getByLabel("Autoriser les relances ciblées avec aperçu avant envoi", {
      exact: true,
    })
    .check();
  await page
    .getByLabel(
      "Permettre d’enregistrer et reprendre la progression après connexion",
      { exact: true },
    )
    .check();
  await page
    .getByLabel("Campagne pour comparer les sessions (facultatif)", {
      exact: true,
    })
    .fill("Sensibilisation");
  const questionCards = page.locator(
    ".forms-question-editor .form-question[data-question-id]",
  );
  await page
    .getByRole("button", { name: "Descendre la question 1", exact: true })
    .click();
  assert.equal(
    await questionCards.nth(1).getAttribute("data-question-id"),
    "q1",
  );
  await page
    .getByRole("button", { name: "Monter la question 2", exact: true })
    .click();
  assert.equal(
    await questionCards.first().getAttribute("data-question-id"),
    "q1",
  );
  await page
    .getByRole("button", { name: "Dupliquer la question 1", exact: true })
    .click();
  assert.equal(await questionCards.count(), 11);
  assert.notEqual(
    await questionCards.nth(1).getAttribute("data-question-id"),
    "q1",
  );
  assert.equal(
    await questionCards.nth(1).locator('input[type="radio"]:checked').count(),
    1,
  );
  assert.equal(
    await questionCards
      .nth(1)
      .getByLabel("Points", { exact: true })
      .inputValue(),
    "1",
  );
  assert.equal(
    await questionCards
      .nth(1)
      .getByLabel("Obligatoire", { exact: true })
      .isChecked(),
    true,
  );
  page.once("dialog", (dialog) => dialog.accept());
  await questionCards
    .nth(1)
    .getByLabel("Préremplir les choix", { exact: true })
    .selectOption("satisfaction");
  assert.equal(
    await questionCards.nth(1).locator(".form-option-editor").count(),
    5,
  );
  assert.equal(
    await questionCards
      .nth(1)
      .getByLabel("Points", { exact: true })
      .inputValue(),
    "0",
  );
  assert.equal(
    await questionCards
      .nth(1)
      .locator(".form-option-editor input:checked")
      .count(),
    0,
  );
  await page
    .getByRole("button", { name: "Supprimer la question 2", exact: true })
    .click();
  assert.equal(await questionCards.count(), 10);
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
  for (const control of await page
    .getByLabel("Obligatoire", { exact: true })
    .all())
    assert.equal(await control.isChecked(), true);
  for (const control of await page.getByLabel("Points", { exact: true }).all())
    assert.equal(await control.inputValue(), "1");
  await page
    .getByRole("button", { name: "Tester le formulaire", exact: true })
    .click();
  assert.equal(
    await page
      .locator(
        'section.form-card section.form-card input[type="radio"]:checked',
      )
      .count(),
    0,
  );
  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  assert.equal(
    await page
      .getByRole("button", { name: "Mobile", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page.waitForFunction(
    () =>
      document.querySelector(".forms-preview-mobile")?.getBoundingClientRect()
        .width <= 391,
  );
  assert.ok(
    (await page
      .locator(".forms-preview-mobile")
      .evaluate((element) => element.getBoundingClientRect().width)) <= 391,
  );
  await page
    .locator('section.form-card input[name="q1"][value="q1o1"]')
    .check();
  await page.getByRole("button", { name: "Ordinateur", exact: true }).click();
  assert.equal(
    await page
      .locator('section.form-card input[name="q1"][value="q1o1"]')
      .isChecked(),
    true,
  );
  await answerQuestions();
  await page
    .getByRole("button", { name: "Tester mes réponses", exact: true })
    .click();
  await page.getByText("Résultat du test : 9 / 10", { exact: false }).waitFor();
  assert.equal(previewCalls, 1);
  assert.equal(submitted, undefined);
  await page.getByRole("button", { name: "Questions", exact: true }).click();
  await page
    .getByLabel("Ou ajouter un ou plusieurs e-mails", { exact: false })
    .fill("person@example.test");
  await page
    .getByRole("button", { name: "Ajouter les destinataires", exact: true })
    .click();
  assert.equal(
    await page
      .getByRole("button", { name: "Dupliquer", exact: true })
      .isEnabled(),
    true,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Publier", exact: true })
      .isEnabled(),
    true,
  );
  await page.getByRole("button", { name: "Dupliquer", exact: true }).click();
  await page
    .getByText("Copie enregistrée. Choisissez ses destinataires.", {
      exact: true,
    })
    .waitFor();
  assert.equal(createCalls, 2);
  assert.equal(form.content.title.endsWith(" (copie)"), true);
  assert.ok(form.content.title.startsWith("Exemple —"));
  assert.deepEqual(form.recipients, []);
  await page
    .getByRole("button", { name: "Mes formulaires", exact: false })
    .click();
  await page.locator(".forms-overview .form-list-item").first().waitFor();
  assert.equal(
    await page.locator(".forms-overview .forms-card-cover").first().isVisible(),
    true,
  );
  await mkdir(new URL("../test-results/forms/", import.meta.url), {
    recursive: true,
  });
  await page.screenshot({
    path: new URL(
      "../test-results/forms/forms-library.png",
      import.meta.url,
    ).pathname.replace(/^\/([A-Z]:)/, "$1"),
    fullPage: false,
  });
  await page.goBack();
  await page.locator(".forms-editor").waitFor();
  await page.waitForFunction(
    (expected) =>
      document.querySelector(".forms-title-input")?.value === expected,
    form.content.title,
    { timeout: 5000 },
  );
  const backTitle = await page.locator(".forms-title-input").inputValue();
  assert.ok(
    backTitle.startsWith("Exemple —"),
    `Back title: ${JSON.stringify(backTitle)}; history: ${JSON.stringify(await page.evaluate(() => window.history.state.ismsForms))}`,
  );
  await page.goForward();
  await page.locator(".forms-overview").waitFor();
  await page.locator(".forms-overview .form-list-item").first().click();
  await page
    .locator("#moderator-navigation")
    .getByRole("link", { name: "Formulaires et questionnaires", exact: true })
    .click();
  await page.locator(".forms-overview").waitFor();
  await page.locator(".forms-overview .form-list-item").first().click();
  const savedTitle = await page.locator(".forms-title-input").inputValue();
  await page.locator(".forms-title-input").fill(savedTitle + " - unsaved");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page
    .locator("#moderator-navigation")
    .getByRole("link", { name: "Formulaires et questionnaires", exact: true })
    .click();
  assert.equal(
    await page.locator(".forms-title-input").inputValue(),
    savedTitle + " - unsaved",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .locator("#moderator-navigation")
    .getByRole("link", { name: "Formulaires et questionnaires", exact: true })
    .click();
  await page.locator(".forms-overview").waitFor();
  await page.locator(".forms-overview .form-list-item").first().click();
  assert.equal(
    await page.locator(".forms-title-input").inputValue(),
    savedTitle,
  );

  await responsive("moderator");
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await page
    .getByText("Ajoutez au moins un destinataire avant de publier.", {
      exact: true,
    })
    .waitFor();
  assert.equal(form.status, "draft");
  await page
    .getByLabel("Ou ajouter un ou plusieurs e-mails", { exact: false })
    .fill("person@example.test");
  await page
    .getByRole("button", { name: "Ajouter les destinataires", exact: true })
    .click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);
  assert.equal(
    await page
      .getByRole("button", { name: "Enregistrer le brouillon", exact: true })
      .evaluate((element) => getComputedStyle(element).borderRadius),
    "8px",
  );
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await page
    .getByText(
      "Publié. Choisissez maintenant un mode d’envoi ; aucune invitation n’a été envoyée.",
      { exact: true },
    )
    .waitFor();
  assert.equal(updateCalls, 1);
  assert.equal(form.status, "published");
  assert.equal(sendCalls, 0);
  const originalSlug = form.slug;
  await page
    .getByLabel("Nom dans l’adresse du formulaire", { exact: true })
    .fill("classification-protection-en");
  await page
    .getByRole("button", { name: "Enregistrer le lien", exact: true })
    .click();
  await page
    .locator('.form-link a[href="/forms/classification-protection-en"]')
    .waitFor();
  assert.notEqual(form.slug, originalSlug);
  assert.equal(form.slug, "classification-protection-en");

  assert.equal(
    await page
      .getByRole("radio", { name: "Envoyer maintenant", exact: true })
      .isChecked(),
    false,
  );
  assert.equal(
    await page
      .getByRole("radio", { name: "À une date précise", exact: true })
      .isChecked(),
    false,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Envoyer maintenant", exact: true })
      .count(),
    0,
  );
  await page
    .getByRole("radio", { name: "À une date précise", exact: true })
    .check();
  await page
    .getByLabel("Date et heure d’envoi", { exact: false })
    .fill("2027-01-15T10:30");
  await page
    .getByRole("button", { name: "Programmer l’envoi", exact: true })
    .click();
  await page.getByText("Programmé", { exact: false }).first().waitFor();
  assert.equal(form.scheduleTimezone, "Europe/Paris");
  await page
    .getByRole("button", { name: "Annuler la programmation", exact: true })
    .click();
  assert.equal(form.scheduleState, "cancelled");
  await page
    .getByRole("radio", { name: "Envoyer maintenant", exact: true })
    .check();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Envoyer maintenant", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Résultats et envois", exact: true })
    .waitFor();
  assert.equal(sendCalls, 1);

  await page
    .getByRole("button", { name: "Aperçu de l’e-mail", exact: true })
    .click();
  await page
    .locator(".form-email-preview")
    .getByRole("link", { name: "Répondre au questionnaire", exact: true })
    .waitFor();
  role = "reader";
  await page.goto(`${origin}/forms/${form.slug}`);
  await page
    .getByRole("button", { name: "Envoyer mes réponses", exact: true })
    .waitFor();
  assert.equal(await page.locator('input[type="radio"]:checked').count(), 0);
  await responsive("participant");
  await answerQuestions();
  await page
    .getByLabel("Je confirme avoir lu le questionnaire.", { exact: true })
    .check();
  await page
    .getByRole("button", { name: "Envoyer mes réponses", exact: true })
    .click();
  await page
    .getByText("Réponse enregistrée. Score : 9 / 10", { exact: false })
    .waitFor();
  assert.ok(activity.openedAt);
  assert.ok(activity.acknowledgedAt);
  await responsive("response");
  role = "admin";
  await page.goto(`${origin}/admin#forms`);
  await page
    .locator("#admin-navigation")
    .getByRole("button", { name: "Formulaires et questionnaires", exact: true })
    .waitFor();
  await page.locator(".form-list-item").first().click();
  await page
    .getByRole("heading", { name: "Résultats et envois", exact: true })
    .waitFor();
  await page.getByText("Lectures confirmées", { exact: true }).waitFor();
  await page
    .getByRole("heading", { name: "Répartition des scores", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Préparer une relance", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Aperçu de la relance", exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Envoyer la relance", exact: true })
      .isEnabled(),
    false,
  );
  await page
    .getByRole("button", { name: "Comparer les sessions", exact: true })
    .click();
  await page.getByText("Session de comparaison", { exact: true }).waitFor();

  await page
    .getByLabel("Suivi des réponses", { exact: true })
    .selectOption("pending");
  await page
    .getByText("Aucun résultat avec ces filtres.", { exact: true })
    .waitFor();
  await page
    .getByLabel("Suivi des réponses", { exact: true })
    .selectOption("all");
  await page
    .getByLabel("Rechercher un destinataire", { exact: true })
    .fill("missing");
  await page
    .getByText("Aucun résultat avec ces filtres.", { exact: true })
    .waitFor();
  await page.getByLabel("Rechercher un destinataire", { exact: true }).fill("");
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", {
      name: "Exporter les réponses détaillées",
      exact: true,
    })
    .click();
  const download = await downloadPromise;
  const csv = await readFile(await download.path(), "utf8");
  assert.ok(csv.includes("person@example.test"));
  assert.ok(csv.includes('"Question";"Answer"'));
  assert.equal(csv.split("\r\n").length, 11);
  await responsive("admin");
  await page
    .locator("#admin-navigation")
    .getByRole("button", { name: "Formulaires et questionnaires", exact: true })
    .click();
  await page.locator(".forms-overview").waitFor();
  await page.goBack();
  await page
    .getByRole("heading", { name: "Résultats et envois", exact: true })
    .waitFor();
  await page
    .locator("#admin-navigation")
    .getByRole("button", { name: "Aide", exact: true })
    .click();
  await page.locator(".forms-editor").waitFor({ state: "detached" });
  await page.goBack();
  await page
    .getByRole("heading", { name: "Résultats et envois", exact: true })
    .waitFor();

  await page
    .getByRole("button", { name: "Exporter les statistiques", exact: true })
    .waitFor();
  await mkdir(new URL("../test-results/forms/", import.meta.url), {
    recursive: true,
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: new URL(
      "../test-results/forms/admin-stats.png",
      import.meta.url,
    ).pathname.replace(/^\/([A-Z]:)/, "$1"),
    fullPage: false,
  });
  await page.getByRole("button", { name: "Archiver", exact: true }).click();
  await page.getByRole("button", { name: "Restaurer", exact: true }).waitFor();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Supprimer définitivement", exact: true })
    .click();
  await page.getByText("Aucun questionnaire.", { exact: true }).waitFor();
  assert.equal(form, null);
  await page
    .getByRole("button", {
      name: "Exemple — Classification en français (10 questions)",
    })
    .click();
  await page
    .getByLabel("Ou ajouter un ou plusieurs e-mails", { exact: false })
    .fill("person@example.test");
  await page
    .getByRole("button", { name: "Ajouter les destinataires", exact: true })
    .click();
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await page
    .getByText(
      "Publié. Choisissez maintenant un mode d’envoi ; aucune invitation n’a été envoyée.",
      { exact: true },
    )
    .waitFor();
  assert.equal(sendCalls, 1);
  assert.equal(
    await page
      .getByRole("button", { name: "Envoyer maintenant", exact: true })
      .count(),
    0,
  );
  await page
    .getByRole("radio", { name: "Envoyer maintenant", exact: true })
    .check();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Envoyer maintenant", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Résultats et envois", exact: true })
    .waitFor();
  assert.equal(sendCalls, 2);
  assert.equal(form.status, "published");
  role = "reader";
  await page.goto(`${origin}/forms`);
  await page
    .getByText("Accès réservé / Restricted access", { exact: true })
    .waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Nouveau formulaire" }).count(),
    0,
  );
  // Verify new respondent controls, branching and signed-in progress restoration.
  submitted = undefined;
  const baseQuestion = {
    required: true,
    points: 0,
    correct: [],
    success: "",
    error: "",
  };
  form = {
    ...form,
    status: "published",
    settings: { saveProgress: true },
    content: {
      title: "Optional controls",
      description: "Mocked browser test",
      questions: [
        {
          ...baseQuestion,
          id: "choose",
          type: "dropdown",
          text: "Choix de test",
          options: [
            { id: "yes", text: "Oui" },
            { id: "no", text: "Non" },
          ],
        },
        {
          ...baseQuestion,
          id: "when",
          type: "date",
          text: "Date de test",
          options: [],
          condition: { questionId: "choose", optionId: "yes" },
        },
        {
          ...baseQuestion,
          id: "rating",
          type: "rating",
          text: "Note de test",
          options: [1, 2, 3, 4, 5].map((n) => ({
            id: `r${n}`,
            text: `${n} ★`,
          })),
        },
      ],
    },
  };
  await page.goto(`${origin}/forms/${form.slug}`);
  await page.getByLabel("Choix de test", { exact: true }).waitFor();
  assert.equal(
    await page.getByLabel("Date de test", { exact: true }).count(),
    0,
  );
  await page
    .getByRole("button", { name: "Envoyer mes réponses", exact: true })
    .click();
  await page.locator("#form-validation-errors").waitFor();
  assert.equal(await page.locator("fieldset[aria-invalid=true]").count(), 2);
  await page.getByLabel("Choix de test", { exact: true }).selectOption("yes");
  await page.getByLabel("Date de test", { exact: true }).fill("2026-12-10");
  await page.locator('.form-rating input[value="r5"]').check();
  await page
    .getByRole("button", { name: "Enregistrer ma progression", exact: true })
    .click();
  await page
    .getByText(
      "Progression enregistrée. Vous pourrez reprendre après connexion.",
      { exact: true },
    )
    .waitFor();
  assert.deepEqual(progressDraft.answers, {
    choose: ["yes"],
    when: "2026-12-10",
    rating: ["r5"],
  });
  await page.reload();
  await page
    .getByText("Votre progression enregistrée a été reprise.", { exact: true })
    .waitFor();
  assert.equal(
    await page.getByLabel("Date de test", { exact: true }).inputValue(),
    "2026-12-10",
  );
  await page.getByLabel("Choix de test", { exact: true }).selectOption("no");
  assert.equal(
    await page.getByLabel("Date de test", { exact: true }).count(),
    0,
  );
  await responsive("optional-controls");
  const source = await readFile(
    new URL("../apps/api/src/notification-email.ts", import.meta.url),
    "utf8",
  );
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exported = {};
  new Function("exports", compiled)(exported);
  const oldPublic = process.env.PUBLIC_URL;
  process.env.PUBLIC_URL = "https://isms.example.test";
  const receipt = {
    title: "Test responsive — résultats du questionnaire",
    score: 5,
    maximum: 10,
    answers: template.content.questions.map((q, index) => {
      const correct = index % 2 === 0;
      return {
        question: q.text,
        answer: q.options.find((o) =>
          correct ? q.correct.includes(o.id) : !q.correct.includes(o.id),
        ).text,
        expected: q.options.find((o) => q.correct.includes(o.id)).text,
        feedback: q.error,
        correct,
      };
    }),
  };
  for (const kind of ["form", "form-result"]) {
    const html = exported.notificationHtml(
      kind === "form"
        ? "Test responsive — invitation"
        : "Résultats du questionnaire",
      "Une invitation lisible sur mobile et ordinateur.",
      "https://isms.example.test/forms/test-responsive",
      kind,
      "fr",
      kind === "form-result" ? receipt : undefined,
    );
    const email = await context.newPage();
    await email.setContent(html);
    for (const width of [375, 768, 1440]) {
      await email.setViewportSize({ width, height: 900 });
      const size = await email.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        viewport: document.documentElement.clientWidth,
      }));
      assert.ok(
        size.width <= size.viewport + 1,
        `${kind} email overflows at ${width}`,
      );
      if (width === 375)
        await email.screenshot({
          path: new URL(
            `../test-results/forms/${kind}-email-mobile.png`,
            import.meta.url,
          ).pathname.replace(/^\/([A-Z]:)/, "$1"),
          fullPage: false,
        });
    }
    await email.close();
  }
  if (oldPublic === undefined) delete process.env.PUBLIC_URL;
  else process.env.PUBLIC_URL = oldPublic;
  assert.deepEqual(errors, []);
  process.stdout.write(
    "PASS: native admin/moderator menus, templates, scored preview without recording, schedule/cancel, email preview, open/read tracking, participant response/receipt notice, statistics, archive/delete and role restrictions. APIs mocked; no email sent.\n",
  );
} finally {
  await browser.close();
}
