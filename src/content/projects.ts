export type Project = {
  title: string;
  subtitle?: string;
  what: string;
  status?: string;
  role: string;
  stack: string;
  /** Null shows `linkPlaceholder` instead. */
  link: { label: string; url: string } | null;
  linkPlaceholder?: string;
};

export type ProjectId = "curi" | "understudy" | "planfinity" | "converge";

export const projects: Record<ProjectId, Project> = {
  curi: {
    title: "Curi",
    subtitle: "Pixel Companion",
    what: "A physical AI companion on a Raspberry Pi. It has a custom-trained face-emotion CNN, wake-word detection and a 64×64 pixel character whose colours shift with its emotions.",
    role: "[TODO: role]",
    stack: "Raspberry Pi, [TODO: rest of the stack]",
    link: null,
    linkPlaceholder: "[TODO: Curi link]",
  },
  // Wording follows the status table in the project's README.
  understudy: {
    title: "Understudy",
    what: "A simulated robot arm that will learn a pick-and-place task by watching a person do it.",
    status: "So far the scene and keyboard control work. Hand control isn't connected yet, and there is no trained policy.",
    role: "[TODO: role]",
    stack: "Python, MuJoCo",
    link: { label: "Understudy on GitHub", url: "https://github.com/adelynntran/understudy" },
  },
  // The stack comes from the repository's package.json.
  planfinity: {
    title: "Planfinity",
    what: "A degree planner for York University students.",
    role: "[TODO: role]",
    stack: "React, Material UI, Supabase",
    link: { label: "Planfinity on GitHub", url: "https://github.com/adelynntran/Planfinity" },
  },
  converge: {
    title: "Converge",
    what: "A real-time multiplayer GPS challenge platform.",
    role: "[TODO: role]",
    stack: "[TODO: stack]",
    link: null,
    linkPlaceholder: "[TODO: Converge link]",
  },
};
