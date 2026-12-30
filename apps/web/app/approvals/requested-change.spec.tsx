import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import RequestedChange from "./requested-change";

const render = (details: string) =>
  renderToStaticMarkup(
    createElement(RequestedChange, { details, locale: "en" }),
  );

describe("requested change", () => {
  it("shows every value the approval authorizes", () => {
    const html = render(
      JSON.stringify({
        retentionUntil: "2035-01-01T00:00:00.000Z",
        legalHold: false,
        reason: "Legal period",
      }),
    );
    for (const text of ["2035-01-01", ">No<", "Legal period"])
      expect(html).toContain(text);
  });
  it("shows unknown content as is", () => {
    expect(render("not json")).toContain("not json");
  });
});
