import type { PortalForm, Question, Results } from "./forms-client";

export const searchText = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export function matchesSearch(value: string, query: string) {
  const text = searchText(value);
  return searchText(query)
    .split(/\s+/u)
    .every((word) => text.includes(word));
}
export function hasAnswer(answer: string | string[]) {
  return Array.isArray(answer) ? answer.length > 0 : answer.trim().length > 0;
}
export function questionStats(question: Question, results: Results) {
  const answers = results.responses.flatMap((response) =>
    response.results.filter(
      (item) => item.questionId === question.id && hasAnswer(item.answer),
    ),
  );
  return {
    answers: answers.length,
    correct: answers.filter((item) => item.correct === true).length,
    options: question.options.map((option) => ({
      ...option,
      count: answers.filter(
        (item) => Array.isArray(item.answer) && item.answer.includes(option.id),
      ).length,
    })),
  };
}
export function formParticipants(form: PortalForm, results: Results) {
  const identity = (value: string) => value.trim().toLowerCase();
  const invited = new Set(form.recipients.map(identity));
  const activity = new Map(
    (results.activity ?? []).map((row) => [identity(row.email), row]),
  );
  const responses = new Map(
    results.responses.map((row) => [identity(row.username), row]),
  );
  const deliveries = new Map(
    results.deliveries.map((row) => [identity(row.email), row]),
  );
  const accounts = new Set([
    ...invited,
    ...activity.keys(),
    ...responses.keys(),
  ]);
  return [...accounts].map((email) => ({
    email,
    invited: invited.has(email),
    activity: activity.get(email),
    response: responses.get(email),
    delivery: deliveries.get(email),
  }));
}

export function campaignParticipants(
  participants: ReturnType<typeof formParticipants>,
  campaignId: string,
) {
  return participants.flatMap((row) => {
    const opened = row.activity?.campaignIds?.includes(campaignId) ?? false;
    const response =
      row.response?.campaignId === campaignId ? row.response : undefined;
    return opened || response
      ? [{ ...row, activity: undefined, response, opened }]
      : [];
  });
}

export function formInsights(form: PortalForm, results: Results) {
  const completed = new Set(
    results.responses.map((item) => item.username.toLowerCase()),
  );
  const started = new Set(
    (results.activity ?? [])
      .filter((item) => item.startedAt)
      .map((item) => item.email.toLowerCase()),
  );
  const scores = results.responses
    .filter((item) => item.maximum > 0)
    .map((item) => (100 * item.score) / item.maximum);
  return {
    pending: form.recipients.filter(
      (email) => !completed.has(email.toLowerCase()),
    ).length,
    inProgress: [...started].filter((email) => !completed.has(email)).length,
    failed: results.deliveries.filter((item) => item.status === "failed")
      .length,
    scores: [0, 25, 50, 75].map((minimum, index) => ({
      label: index === 3 ? "75–100 %" : `${minimum}–<${minimum + 25} %`,
      count: scores.filter(
        (score) =>
          score >= minimum &&
          (index === 3 ? score <= 100 : score < minimum + 25),
      ).length,
    })),
  };
}

export function visibleQuestions(
  questions: Question[],
  answers: Record<string, unknown>,
) {
  const visible = new Set<string>();
  return questions.filter((q) => {
    const condition = q.condition;
    const show =
      !condition ||
      (visible.has(condition.questionId) &&
        Array.isArray(answers[condition.questionId]) &&
        (answers[condition.questionId] as unknown[]).includes(
          condition.optionId,
        ));
    if (show) visible.add(q.id);
    return show;
  });
}
