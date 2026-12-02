"use client";
import { useEffect, useState } from "react";
import { request } from "./forms-client";
import "./forms.css";

export default function FormsRoute() {
  const [error, setError] = useState("");
  useEffect(() => {
    request<{ isAdmin: boolean; isModerator: boolean }>("me")
      .then((me) => {
        if (!me.isAdmin && !me.isModerator) {
          setError("Accès réservé / Restricted access");
          return;
        }
        window.location.replace(
          me.isAdmin ? "/admin#forms" : "/moderator#moderator-forms",
        );
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  return (
    <main className="forms-workspace">
      <p role={error ? "alert" : "status"}>{error || "…"}</p>
    </main>
  );
}
