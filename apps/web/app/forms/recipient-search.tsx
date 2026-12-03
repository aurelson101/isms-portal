"use client";
import { useEffect, useRef, useState } from "react";
import { translate } from "../i18n/translate";
import { request, type FormLocale } from "./forms-client";
import { searchText } from "./forms-insights";

type User = { username: string; displayName: string; email: string | null };
export function RecipientSearch({
  locale,
  selected,
  onAdd,
  onRemove,
}: {
  locale: FormLocale;
  selected: string[];
  onAdd: (emails: string[]) => void;
  onRemove: (email: string) => void;
}) {
  const t = (fr: string, en: string) => translate(locale, fr, en);
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<User[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const search = async () => {
    if (busy || query.trim().length < 2) return;
    const current = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const found = await request<User[]>(
        `admin/forms/recipients?q=${encodeURIComponent(query.trim())}`,
      );
      if (current !== generation.current) return;
      const unique = new Map<string, User>();
      for (const user of found)
        if (user.email)
          unique.set(user.email.trim().toLowerCase(), {
            ...user,
            email: user.email.trim().toLowerCase(),
          });
      setUsers(
        [...unique.values()].sort((a, b) => {
          const rank = (user: User) =>
            [user.email, user.username, user.displayName].some(
              (value) => searchText(value ?? "") === searchText(query),
            )
              ? 0
              : 1;
          return (
            rank(a) - rank(b) ||
            a.displayName.localeCompare(b.displayName, locale)
          );
        }),
      );
    } catch (e) {
      if (current === generation.current) setError((e as Error).message);
    } finally {
      if (current === generation.current) setBusy(false);
    }
  };
  return (
    <section className="forms-recipient-search" aria-busy={busy}>
      <div className="form-toolbar forms-search-toolbar">
        <label>
          {t("Rechercher dans l’annuaire", "Search directory")}
          <input
            type="search"
            maxLength={120}
            value={query}
            placeholder={t(
              "Nom, identifiant ou e-mail",
              "Name, username or email",
            )}
            onChange={(e) => {
              generation.current++;
              setQuery(e.target.value);
              setUsers(null);
              setBusy(false);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void search();
              }
            }}
          />
        </label>
        <button
          disabled={busy || query.trim().length < 2}
          onClick={() => void search()}
        >
          {busy
            ? t("Recherche en cours…", "Searching…")
            : t("Rechercher", "Search")}
        </button>
      </div>
      <p className="forms-search-hint">
        {t(
          "20 résultats maximum. Précisez le nom ou l’adresse si la personne est absente.",
          "Up to 20 results. Refine the name or email if the person is missing.",
        )}
      </p>
      {error && <p role="alert">{error}</p>}
      {users !== null && (
        <>
          <div className="form-toolbar">
            <span role="status">
              {users.length} {t("résultats", "results")}
            </span>
            <button
              disabled={!users.some((user) => !selected.includes(user.email!))}
              onClick={() => onAdd(users.map((user) => user.email!))}
            >
              {t("Ajouter les résultats", "Add results")}
            </button>
            <button
              onClick={() => {
                generation.current++;
                setQuery("");
                setUsers(null);
                setBusy(false);
                setError("");
              }}
            >
              {t("Effacer", "Clear")}
            </button>
          </div>
          {!users.length && (
            <p>
              {t(
                "Aucune personne avec une adresse e-mail. Affinez votre recherche.",
                "No person with an email address. Refine your search.",
              )}
            </p>
          )}
          <div
            className="forms-recipient-results"
            aria-label={t("Résultats de l’annuaire", "Directory results")}
          >
            {users.map((user) => (
              <label className="form-choice" key={user.email!}>
                <input
                  type="checkbox"
                  checked={selected.includes(user.email!)}
                  onChange={(e) =>
                    e.target.checked
                      ? onAdd([user.email!])
                      : onRemove(user.email!)
                  }
                />
                <span>
                  <strong>{user.displayName || user.username}</strong>
                  <small>{user.email}</small>
                </span>
              </label>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
