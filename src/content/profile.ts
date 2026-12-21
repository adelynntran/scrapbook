/**
 * Facts about Adelynn. Anything missing is a visible "[TODO: ...]" string or null.
 * A null link shows its placeholder instead of a dead link.
 */
export const profile = {
  firstName: "Adelynn",
  lastName: "Tran",
  intro: "Computer science student in Toronto, interested in machine learning research and space robotics.",
  // \u2060 keeps "Co-op" on one line.
  bio: [
    "I'm a third-year Computer Science Honours Co-\u2060op student at York University's Lassonde School of Engineering in Toronto.",
    "I'm interested in machine learning research and space robotics.",
  ],
  research: "[TODO: research wording, emotion recognition in conversation or multimodal sentiment analysis?]",

  /** Put a resume without a phone number in public/ and set this to "/resume.pdf". */
  resumeUrl: null as string | null,
  resumePlaceholder: "[TODO: web resume without phone number]",

  email: null as string | null,
  emailPlaceholder: "[TODO: public email]",
  github: "https://github.com/adelynntran",
  linkedin: null as string | null,
  linkedinPlaceholder: "[TODO: LinkedIn link]",
};

export type Profile = typeof profile;
