export type Project = {
  title: string;
  subtitle: string;
  text: string[];
  stack: string;
  link: { label: string; url: string };
};

export type ProjectId = "percy" | "smartcane";

export const projects: Record<ProjectId, Project> = {
  // What works and what does not follows the status table in the project's README.
  percy: {
    title: "Percy",
    subtitle: "short for Perseverance",
    text: [
      "A simulated robot arm that learns by copying my hand. So far, it places a cube about one time in four.",
      "I'm also teaching it about boxes by touch, and to notice when it might be wrong. It passed the first test, then got zero gravity confidently wrong.",
    ],
    stack: "Python, PyTorch, MuJoCo",
    link: { label: "Percy on GitHub", url: "https://github.com/adelynntran/percy" },
  },
  // \u2060 keeps "co-developed" on one line.
  smartcane: {
    title: "SmartCane",
    subtitle: "assistive navigation",
    text: [
      "A cane prototype I co-\u2060developed. It ranks YOLOv8n detections and sends the top hazard over UDP to a Raspberry Pi Pico for audio and vibration alerts, with hysteresis to prevent flickering between warnings.",
    ],
    stack: "Python, YOLOv8n, UDP, MicroPython",
    link: {
      label: "SmartCane on GitHub",
      url: "https://github.com/Qaisar-Khawaja/S.I.G.H.T-Smart-Intelligent-Guidance-and-Haptic-Technology-",
    },
  },
};

/** Smaller work that is only on the old computer in the room, in the words of the resume. */
export const otherProjects = [
  {
    title: "Gastric Ultrasound Analysis",
    text: ["Computer vision-based.", "I built Python tools to organize annotated ultrasound frames, and refined labeling criteria with clinical experts."],
    stack: "Python, CVAT, YOLO, SAM",
  },
  {
    title: "Hack Canada",
    text: ["Judging platform, as a volunteer.", "I contributed to the internal platform for judging 210 projects, at an event with 700+ hackers and 30 judges."],
    stack: "Next.js, TypeScript, Supabase",
  },
];
