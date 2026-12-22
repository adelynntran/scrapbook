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
      "A simulated robot arm that will learn to pick things up and place them by watching a person do it.",
      "So far I can drive Percy from the keyboard, or with my bare hand through a webcam. There is no trained policy yet: Percy is still learning.",
    ],
    stack: "Python, MuJoCo",
    link: { label: "Percy on GitHub", url: "https://github.com/adelynntran/percy" },
  },
  // \u2060 keeps "co-developed" on one line.
  smartcane: {
    title: "SmartCane",
    subtitle: "vision-guided navigation",
    text: [
      "An assistive navigation prototype I co-\u2060developed. It uses YOLOv8n object detection to spot obstacles, and warns with real-time audio and haptic alerts.",
    ],
    stack: "Python, YOLO, ByteTrack",
    link: {
      label: "SmartCane on GitHub",
      url: "https://github.com/Qaisar-Khawaja/S.I.G.H.T-Smart-Intelligent-Guidance-and-Haptic-Technology-",
    },
  },
};
