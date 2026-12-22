import type { CSSProperties } from "react";
import { profile } from "../content/profile";
import { projects } from "../content/projects";
import type { Content } from "../content/scraps";
import { Arrow, BinderClip, PaperClip, PostageDrawing } from "./drawings";

/** The paper that a piece of text lies on. The stylesheet draws it behind the text. */
const paper = (name: string) => ({ "--sheet": `url(/textures/${name}.webp)` }) as CSSProperties;

export function ScrapContent({ content: c }: { content: Content }) {
  switch (c.type) {
    case "name":
      return (
        <h1 tabIndex={-1}>
          <span className="strip first" style={paper("torn-name")}>
            {profile.firstName}
          </span>{" "}
          <span className="strip last" style={paper("torn-black")}>
            {profile.lastName}
          </span>
        </h1>
      );
    case "heading":
      return (
        <h1 className="label" tabIndex={-1} style={paper("torn-black-label")}>
          {c.text}
        </h1>
      );
    case "intro":
      return (
        <p className="paper" style={paper("torn-grid")}>
          {profile.intro}
        </p>
      );
    case "links":
      return (
        <div className="tag" style={paper("tag")}>
          {c.which === "resume" ? <a href={profile.resumeUrl}>Resume</a> : <a href="#projects">Projects</a>}
        </div>
      );
    case "window":
      return (
        <>
          <div className="view">
            <img src={c.src} alt={c.alt} width={1200} height={1300} draggable={false} />
          </div>
          <img className="tear" src="/textures/window.webp" alt="" width={1200} height={1520} draggable={false} />
        </>
      );
    case "image":
      return <img src={c.src} alt={c.alt} width={c.width} height={c.height} draggable={false} />;
    case "handwriting":
      return (
        <p className={`hand ${c.arrow ?? ""}`}>
          {c.text}
          {c.arrow && <Arrow to={c.arrow} />}
        </p>
      );
    case "note":
      return (
        <p className="paper hand" style={paper("torn-note")}>
          {c.text}
        </p>
      );
    case "bio":
      return (
        <div className="paper" style={paper("torn-grid-tall")}>
          {profile.bio.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      );
    case "research":
      return (
        <div className="paper" style={paper("torn-note")}>
          <h2>Undergraduate research</h2>
          <p className="research-title">{profile.research.title}</p>
          <p>{profile.research.where}</p>
          <p className="dates">{profile.research.dates}</p>
        </div>
      );
    case "ticket":
      return (
        <div className="stub" style={paper(`ticket-${c.look}`)}>
          <span className="admit" aria-hidden="true">
            INTERN
          </span>
          <div>
            <h2>{c.company}</h2>
            <p>{c.job}</p>
            <p>{c.team}</p>
            <p className="dates">{c.dates}</p>
          </div>
        </div>
      );
    case "postage":
      return (
        <div className="postage" style={{ ...paper("postage"), "--tint": `var(--stamp-${c.tint})` } as CSSProperties}>
          <div>
            <PostageDrawing art={c.art} />
            <p>{c.name}</p>
          </div>
        </div>
      );
    case "project": {
      const p = projects[c.id];
      return (
        <article className="paper" style={paper(c.paper)}>
          <h2>
            {p.title} <small>{p.subtitle}</small>
          </h2>
          <div data-selectable>
            {p.text.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <p className="stack">Made with {p.stack}</p>
          </div>
          <p className="project-link">
            <a href={p.link.url}>{p.link.label}</a>
          </p>
        </article>
      );
    }
    case "stamp":
      return (
        <p className={`ink ${c.look}`}>
          {c.lines.map((line) => (
            <span key={line}>{line} </span>
          ))}
        </p>
      );
    case "clip":
      return c.look === "binder" ? <BinderClip /> : <PaperClip />;
  }
}
