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
- Free text and calendar dates, unscored. Dates are validated on the server.
- Dropdown lists (one selection) and five-star ratings (unscored).
- Optional display conditions based on an option in an earlier question. Hidden
  branches are excluded from required-answer validation and score maximums. Cycles,
  forward references and unknown options are rejected. Changing a parent choice
  can clear invalid conditions; review the notification before publishing.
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

Groups and distribution lists are searched by name, mail and proxy address within
the configured directory base, including distribution groups outside the security
ACL group filter. Preview members, then Add members to expand the list into
individual active user addresses. No invitation is sent to the group itself:
recipients need their own signed-in address to respond. Expansion follows the
connector's nested-group setting. Membership is captured when adding the list,
not dynamically at send time. Lists exceeding 200 members are rejected rather
than truncated; combined selections must also remain within 200. This searches
LDAP/AD groups; cloud-only or dynamic Exchange lists are not resolved by LDAP.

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
confirmation is self-declared. No pass threshold is implied. Optional features are disabled on existing forms.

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
proof.

## Optional campaign controls

Configure **Form options** while preparing the draft. Publishing freezes content
and options; duplicate a published form to prepare another campaign session.

1. Enable targeted reminders to expose **Prepare a reminder** in Results. The
   preview lists only non-respondents with a provider-accepted invitation. Review
   the recipients, then confirm sending. Eligibility is checked again on the server.
   At most one reminder attempt per recipient is allowed in 24 hours, including
   failed or uncertain attempts. Reminders are manual; they are not sent merely
   because the option is checked. Provider acceptance is not delivery proof.
2. Set an optional response deadline in the displayed local timezone. The API
   rejects submissions immediately after the deadline; the worker marks the form
   closed on its next pass. Invitations cannot be scheduled after that date. The
   deadline appears on the form and in invitations (Europe/Paris in email).
3. Set per-question display conditions. A child only appears when its parent is
   visible and its selected answers contain the configured option. Changing a
   parent answer clears answers in hidden branches.
4. Select date, dropdown or five-star rating in Type. Satisfaction remains a
   five-choice preset. Use single or multiple choices for scored quizzes.
5. Set the same optional campaign name on related forms and use Compare sessions
   in Results. Up to 20 sessions show recipient counts, participation and average
   score. Only compare equivalent questionnaires and populations. Questions to
   review lists up to three scored questions with the lowest correct-answer rates.
6. Enable saving progress to offer an explicit Save my progress button. Draft
   answers are stored on the server for the signed-in invited account, restored
   after reconnection, and removed after submission or form deletion. They are
   not submitted responses and do not count as completions. No browser storage is
   used. Required-field errors link to their questions; keyboard focus indicators,
   legends, labels and accessible controls are always present.

Administrators and moderators use the same FormsPanel, options, results and API
permissions. Both have a help entry using shared form instructions. Administrative
identity, server and global configuration menus remain role restricted.

## Customize the form address

In the saved form, open **Sending and link** (or the draft's link section), enter
a URL name and choose **Save link**. Administrators and moderators can rename
links without changing questions or responses. Use 3–90 lowercase letters, digits
and single hyphens; enter only the part after `/forms/`. Duplicates and reserved
paths are rejected. Published forms can also be renamed outside an active send.
Existing invitations keep working through retained aliases. Deleted form addresses
remain reserved to prevent an old invitation from reaching a different form.
