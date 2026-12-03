# Forms and questionnaires

Administrators and moderators manage forms from their respective **Forms and
questionnaires** menu. Recipients sign in with their invited email address.
API permissions remain authoritative; forms are not anonymous or public surveys.

## Prepare a form

Create a draft or adapt a clearly labelled French or English example. Examples
are starting points, not ready-to-send organizational policies. Each form has one
content language (FR, EN, ES or SK); duplicate and translate the content manually
for another language. Changing the interface language does not translate questions.

A form supports up to 50 questions, each with a required/optional setting:

- Single choice or multiple choices, with 2–10 options.
- Free text, unscored.
- Yes/No, True/False and five-level Satisfaction presets. Applying a preset to
  existing choices requires confirmation, assigns new option identifiers, resets
  points to zero and clears the previous correction and feedback.
- Optional quiz points (0–100 per question), correct answers and feedback.
  Multiple-choice scoring requires the exact set of correct answers.
- Question duplication and reordering preserve correct-answer associations.

Save the draft and use desktop/mobile preview to test scoring. Preview does not
record a production response or send an invitation. Returning to the library,
clicking the Forms menu or navigating back prompts before discarding unsaved edits.

## Find recipients and send

Search by name, username or email (at least two characters), then press Enter or
Search. Results are deduplicated by email and sorted by name, with exact matches
first. The directory returns **at most 20 results**; a broad search is not a full
employee listing. Refine it when someone is missing. Results stay in a scrollable
panel; select individuals or Add results. Bulk addition adds only the displayed
results. Alternatively paste email addresses separated by semicolons or newlines.
A maximum of 200 unique valid email addresses is enforced.

Publish, review recipients and choose **Send now** or schedule a date/time with
its timezone. Sending now cancels a pending schedule. The worker processes scheduled
forms periodically, so actual sending may follow the selected time. Each person
receives an individual invitation; after responding they receive a localized
receipt containing their answers and the correction. Provider acceptance does not
prove downstream mailbox delivery. Check failures and retry when needed.

## Read results

Refresh results to load current data. Global indicators show sent invitations,
openings, self-confirmed reads, responses, non-respondents, started but incomplete
forms, failed sends, average score and measured duration when available.
The score histogram includes scored submissions only. Per-question distributions
exclude blank optional answers; percentages use that question's answered count.
Multiple-choice percentages can sum to more than 100%. Unscored questions do not
show a correctness rate. Existing response data is not rewritten.

Search recipients and filter All, Awaiting response, Responses received or Sending
failures. These filters apply to the recipient table, response details and CSV
exports. Global indicators and charts continue to describe the entire form.

- **Export statistics**: recipient email, opening/read/start/submission timestamps
  and score.
- **Export detailed answers**: one row per question in submitted responses, with
  readable option text and points. Unanswered questions remain empty.

Exports use UTF-8 BOM, semicolon-separated quoted cells and spreadsheet formula
protection. Treat them as personal data and distribute only to authorized people.
An opening means an authenticated form page load, not an email-open event; a read
confirmation is self-declared. No automatic reminder or pass threshold is implied.

## Troubleshooting

- Missing directory person: refine the query; only entries with email addresses
  can be added. Check the directory connector if a search fails.
- Cannot publish: save a valid title/questions/corrections and at least one recipient.
- Published questions cannot be edited: duplicate the form to prepare a new version.
- No statistics: preview creates no response; wait for actual recipients and refresh.
- No mail: distinguish provider acceptance, failed sending and mailbox delivery.
- A CSV has fewer rows: clear the results filters and export again.

## Targeted validation

`tests/forms-ui.smoke.mjs` exercises the real web interface against mocked APIs;
it does not send mail. `forms-insights.spec.ts`, `question-editor.spec.ts` and
`forms-navigation.spec.ts` cover counts, search matching, presets and navigation.
Live frontend health checks complement these tests; they are not mailbox delivery
proof. Future options: conditional branching, explicit response deadlines and
configurable reminders for non-respondents.
