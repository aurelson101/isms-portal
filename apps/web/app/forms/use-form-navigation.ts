"use client";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  formsNavigationEvent,
  readFormLocation,
  writeFormLocation,
  type FormLocation,
} from "./forms-navigation";

type Options = {
  ready: boolean;
  busy: boolean;
  dirty: boolean;
  confirmDiscard: () => boolean;
  onHome: () => void;
  onOpen: (id: string, view?: string) => void;
  onNew: (kind: "new" | "fr" | "en") => void;
  onBusy: () => void;
};
export function useFormNavigation(options: Options) {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const previous = useRef<{ state: unknown; url: string } | null>(null);
  const navigate = useCallback((location: FormLocation, replace = false) => {
    writeFormLocation(location, replace);
    previous.current = {
      state: window.history.state,
      url: window.location.href,
    };
  }, []);
  const home = useCallback(
    () =>
      window.dispatchEvent(
        new CustomEvent(formsNavigationEvent, {
          cancelable: true,
          detail: "home",
        }),
      ),
    [],
  );
  useEffect(() => {
    if (!options.ready) return;
    const apply = (location: FormLocation) => {
      const current = latest.current;
      if (location.kind === "home") current.onHome();
      else if (location.kind === "form")
        current.onOpen(location.id!, location.view);
      else current.onNew(location.kind);
    };
    const allowed = () => {
      const current = latest.current;
      if (current.busy) {
        current.onBusy();
        return false;
      }
      return !current.dirty || current.confirmDiscard();
    };
    const menu = (event: Event) => {
      if (!allowed()) {
        event.preventDefault();
        return;
      }
      if ((event as CustomEvent<string>).detail === "home") {
        if (readFormLocation().kind !== "home") navigate({ kind: "home" });
        latest.current.onHome();
        window.scrollTo({ top: 0 });
      }
    };
    const pop = () => {
      if (!allowed()) {
        if (previous.current)
          window.history.pushState(
            previous.current.state,
            "",
            previous.current.url,
          );
        return;
      }
      previous.current = {
        state: window.history.state,
        url: window.location.href,
      };
      if (["#forms", "#moderator-forms"].includes(window.location.hash))
        apply(readFormLocation());
    };
    const initial = readFormLocation();
    navigate(initial, true);
    window.addEventListener(formsNavigationEvent, menu);
    window.addEventListener("popstate", pop);
    if (initial.kind !== "home") apply(initial);
    return () => {
      window.removeEventListener(formsNavigationEvent, menu);
      window.removeEventListener("popstate", pop);
    };
  }, [options.ready, navigate]);
  return { navigate, home };
}
