"use client";
import { localizedPair, translate } from "../i18n/translate";
import type { FormLocale } from "./forms-client";

export const formsHelpTitle: [string, string] = [
  "Formulaires et questionnaires",
  "Forms and questionnaires",
];
export const formsHelpSteps: [string, string][] = [
  [
    "Options facultatives : activez les relances avec aperçu, une date limite, la reprise de progression et un nom de campagne pour comparer les sessions. Les questions peuvent dépendre d’un choix précédent. Date, liste déroulante et note sur 5 étoiles sont disponibles dans Type. Les erreurs obligatoires proposent un accès au champ concerné.",
    "Optional settings: enable reminders with preview, a deadline, progress saving and a campaign name for session comparison. Questions can depend on an earlier choice. Date, dropdown and five-star rating are available under Type. Required-field errors link to the affected field.",
  ],
  [
    "Créez un brouillon ou adaptez un exemple. Un formulaire correspond à une langue ; dupliquez-le pour préparer une autre version linguistique.",
    "Create a draft or adapt an example. Each form has one language; duplicate it to prepare another language version.",
  ],
  [
    "Choisissez réponse unique, réponses multiples ou texte libre. Les modèles Oui/Non, Vrai/Faux et Satisfaction remplacent les choix après confirmation et remettent la notation à zéro. Pour un quiz, définissez les points et les bonnes réponses.",
    "Choose single choice, multiple choices or free text. Yes/No, True/False and Satisfaction presets replace choices after confirmation and reset scoring. For a quiz, set points and correct answers.",
  ],
  [
    "Recherchez un nom, identifiant ou e-mail puis appuyez sur Entrée. L’annuaire retourne au maximum 20 personnes : affinez la recherche au besoin. Ajoutez une personne ou les résultats affichés, dans la limite de 200 destinataires.",
    "Search a name, username or email and press Enter. The directory returns up to 20 people: refine the search as needed. Add a person or the displayed results, with a maximum of 200 recipients.",
  ],
  [
    "Enregistrez puis testez l’aperçu : aucune réponse ni invitation réelle n’est créée. Publiez puis choisissez Envoyer maintenant ou une date et heure avec son fuseau. Le lien est réservé aux destinataires connectés.",
    "Save and test the preview: no real response or invitation is created. Publish, then choose Send now or a date and time with its timezone. The link is restricted to signed-in recipients.",
  ],
  [
    "Dans Résultats, actualisez les données, filtrez les non-répondants ou les échecs et exportez les statistiques ou les réponses détaillées en CSV. Les exports suivent les filtres ; les graphiques restent globaux. Les questions facultatives sans réponse sont exclues des répartitions.",
    "In Results, refresh data, filter non-respondents or failures and export statistics or detailed answers as CSV. Exports follow filters; charts remain global. Unanswered optional questions are excluded from distributions.",
  ],
  [
    "Accepté par Microsoft Graph ne garantit pas la réception. Une ouverture correspond à l’accès au formulaire, pas à l’ouverture du mail ; la lecture est déclarative. Les réponses et exports contiennent des données personnelles : limitez leur diffusion.",
    "Accepted by Microsoft Graph does not guarantee delivery. An opening records access to the form, not opening the email; reading is self-declared. Responses and exports contain personal data: limit their distribution.",
  ],
];
export function FormsHelp({
  locale,
  open,
}: {
  locale: FormLocale;
  open?: boolean;
}) {
  return (
    <details className="forms-inline-help" open={open}>
      <summary>
        {translate(
          locale,
          "Comment utiliser les formulaires ?",
          "How to use forms",
        )}
      </summary>
      <ol>
        {formsHelpSteps.map((step) => (
          <li key={step[1]}>{localizedPair(locale, step)}</li>
        ))}
      </ol>
    </details>
  );
}
