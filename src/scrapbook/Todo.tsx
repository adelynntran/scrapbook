/** Text in which every "[TODO: ...]" stands out, so a missing fact cannot pass for a real one. */
export function Text({ children }: { children: string }) {
  return children.split(/(\[TODO:[^\]]*\])/).map((part, i) =>
    part.startsWith("[TODO:") ? (
      <mark className="todo" key={i}>
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
