/** Facts about Adelynn, in the words of her resume where it has them. */
export const profile = {
  firstName: "Adelynn",
  lastName: "Tran",
  intro: "Computer science student in Toronto, interested in machine learning research and space robotics.",
  // \u2060 keeps "Co-op" on one line.
  bio: [
    "I'm a third-year Computer Science Honours Co-\u2060op student at York University's Lassonde School of Engineering in Toronto.",
    "I'm interested in machine learning research and space robotics.",
  ],
  research: {
    title: "Multimodal Sentiment Analysis with LLM-Based Agents",
    where: "Undergraduate directed studies, York University",
    dates: "2026 to present",
  },

  /** Only ever a resume without a phone number. */
  resumeUrl: "/resume.pdf",
  email: "adelynn.tr@gmail.com",
  github: "https://github.com/adelynntran",
  linkedin: "https://www.linkedin.com/in/adelynntran810/",
};

export type Profile = typeof profile;
