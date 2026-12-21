import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { profile } from "../../src/content/profile";
import { scraps, startingPieces } from "../../src/content/scraps";
import { Ribbon } from "../../src/scrapbook/Ribbon";
import { Text } from "../../src/scrapbook/Todo";

describe("content", () => {
  it("gives every scrap its own id", () => {
    expect(new Set(scraps.map((s) => s.id)).size).toBe(scraps.length);
  });

  it("never lets a piece with a quick link be picked up", () => {
    const movable = Object.keys({ ...startingPieces("wide"), ...startingPieces("phone") });
    expect(movable).not.toContain("resume-tag");
    expect(movable).not.toContain("projects-tag");
  });

  it("makes the resume a plain link as soon as there is one", () => {
    const html = renderToStaticMarkup(<Ribbon profile={{ ...profile, resumeUrl: "/resume.pdf" }} open={() => {}} />);
    expect(html).toContain('<a href="/resume.pdf">Resume</a>');
  });

  it("marks placeholders inside a sentence", () => {
    expect(renderToStaticMarkup(<Text>{"Python, [TODO: rest]"}</Text>)).toBe('Python, <mark class="todo">[TODO: rest]</mark>');
  });
});
