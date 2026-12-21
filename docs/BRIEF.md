# Project brief: my scrapbook website with a robot arm living in it

You are helping me design and build my personal website. Read this whole brief before you suggest or write anything. It covers the idea, the feel, the features, the technical direction, the build order, and what is still undecided.

Items marked **[Decided]** come from me, so keep them. Items marked **[Default]** are a proposed direction I am open to changing. Follow them unless you have a better idea, and if you do, tell me before switching. Items marked **[Open]** need my answer.

## 1. The idea in short

My personal website is a digital scrapbook. It looks like a real handmade journal: torn paper, taped photos, stickers, stamps, handwriting. **A Canadarm-style robot arm lives on the page.** It interacts with visitors, picks up pieces of the scrapbook, and moves them around like Lego.

Visitors can decorate the scrapbook themselves by moving and adding stickers, photos and notes. They can do that with a mouse or touch, or turn on their webcam so the robot arm follows their real hand. Pinching grabs a piece, and opening the hand drops it.

What a visitor should feel, in order:
1. "Oh, this is pretty."
2. "Wait, I can move things?"
3. "Wait, the robot is following MY HAND?"
4. "Who made this? I should talk to her."

## 2. Who I am

- Adelynn Tran, third-year Computer Science Honours Co-op student at York University (Lassonde School of Engineering), Toronto
- Interested in machine learning research and space robotics, which is why the arm is a Canadarm
- Software engineering internships at Shopify (Trust team, fall 2026) and RBC (Security Insights & AI Development, January to April 2026)
- Undergraduate research on Emotion Recognition in Conversation
- Speaks Vietnamese, English, French, German and Japanese

**Who visits:** recruiters and engineers hiring for summer 2027 internships, professors and grad programs, and friends or other developers who came to play. Recruiters may give the site 30 seconds, so the playful parts must never hide the useful parts.

**Content rule:** never invent facts, metrics, links, dates, hobbies or quotes about me. Where you lack content, use an obvious placeholder such as `[TODO: Curi screenshot]` and list all placeholders for me at the end.

## 3. Visual direction

**[Decided]** The site should feel like a physical scrapbook or journal. I will attach reference images if this chat supports them. In words, they are:

- **Reference A, moody and cinematic:** an open black notebook with grid paper on rumpled white fabric. A strip of paper is torn open to reveal a sailboat on a dark sea. There are film-still photos, a red wax seal, a butterfly, a date stamp, torn script paper and small handwritten notes. Palette: cream, sea grey, black, deep red.
- **Reference B, playful and personal:** a monthly wrap-up spread. It has cutout photos of a person with a white outline, words on torn grid-paper strips, gold star stickers, a tidy photo grid on navy, small handwritten labels with arrows, and a binder clip on the edge. Palette: navy, light blue, warm brown, yellow.
- **Reference C, soft and editorial:** collage spreads with botanical photos, elegant serif and script type, vintage postcards, pearls, lace and stamps. Palette: cream, sage, muted green, deep violet.

**[Default]** Use the materials from A (torn paper, grid paper, wax seal, date stamp) with the cutouts and handwritten labels from B.

**[Open]** The final palette: sea grey (A), navy (B) or botanical (C). Until I choose, use A and keep every colour in design tokens so it can be swapped easily.

Craft guidelines:
- Use real scanned or photographed textures (torn paper, tape, grid paper) as transparent WebP or PNG files. Paper made only from CSS tends to look fake. If you have no assets yet, make clean placeholders and list the files I need to supply.
- Give every scrap a slight rotation, a soft shadow and a believable layer order. Lifted scraps get a larger, softer shadow.
- Pair a handwriting font for short labels with a very readable font for body text. Never set long text in handwriting.
- Leave breathing room. Each spread needs one clear focal point.
- Avoid the generic portfolio look: no gradient hero, no identical rounded cards, no skill percentage bars.
- The reference images are inspiration only. Do not reuse their photos, people, logos or text.

## 4. Structure

**[Default]** The site is an open notebook, and each section is a two-page spread. Visitors move between spreads with page turns, tabs on the notebook edge, or the keyboard.

| Spread | Contents |
|---|---|
| Cover | My name, a one-line intro, links to my resume and projects, and a hint that things can be moved |
| About me | Cutout photo, short bio, languages, small personal objects such as my drawings |
| Projects | One collage per project, each with a date stamp, what it does, my role, the tech stack and links |
| Experience | Internships and research, designed like tickets, tags or postcards |
| Hobbies | Personal scraps, content to be supplied by me |
| Guestbook | The one spread that visitors decorate for everyone |
| Contact | A wax seal that acts as the contact button, plus email, GitHub and LinkedIn |

Projects to feature:
- **Curi (Pixel Companion):** a physical AI companion on a Raspberry Pi, with a custom-trained face-emotion CNN, wake-word detection and a 64×64 pixel character whose colours shift with its emotions
- **Planfinity:** a degree planner for York University students
- **Converge:** a real-time multiplayer GPS challenge platform
- **Canadarm That Learns:** a simulated robot arm in the browser that you control with your hand through a webcam. It records demonstrations, then learns to do the task by itself. **This is planned and not built yet, so label it as in progress.**

## 5. Moving and decorating

- **[Decided]** Visitors can modify the scrapbook's components (stickers, photos and so on), as if they were decorating my scrapbook.
- **[Decided]** Pieces can be picked up and placed like Lego.
- **[Default]** Pieces snap gently into nearby slots and can also be placed freely.
- **[Default]** A sticker tray lets visitors add new stickers, and they can rotate and layer them.
- **[Default]** Changes on normal spreads are visible only to that visitor. They are saved in the visitor's own browser, with a "reset page" button.
- **[Default]** The guestbook spread is shared. Visitors can place stickers from my set and leave short notes. There are no image uploads. I can approve, hide or delete entries, and there is rate limiting and basic text filtering.
- Dragging a piece must never trigger its link by accident, and links must still work with a normal click or tap.

**[Open]** Whether I want this local-plus-guestbook mix or a fully shared scrapbook.

## 6. The robot arm

### What it does
**[Decided]** The arm lives on the website, interacts with visitors, and can physically move the site's components.

It has two modes:

1. **Autonomous:** the arm acts on its own. It watches the cursor, tidies pieces that visitors moved, brings the resume when someone presses "hire me", reacts to being ignored, and rearranges small decorations.
2. **Hand control:** **[Decided]** the arm tracks the visitor's real hand through the webcam. Hand position moves the gripper, a pinch closes it, and an open hand releases.

### Personality
**[Decided]** The arm is **passive-aggressive, clumsy and whimsical**.

- **Passive-aggressive:** it judges your decorating and quietly "fixes" it. Example lines: "oh, we're putting it *there*. okay." / "no, it's fine. I liked it straight, but it's fine." / "I just cleaned that."
- **Clumsy:** it drops things, gets tape stuck to its gripper, overshoots, and acts as if that was the plan.
- **Whimsical:** it waves, hoards one favourite sticker, peeks over the page edge, and naps when nothing happens.

It is sassy and still lovable. Its jokes are about the decorating, never about the visitor's looks, body or identity.

**[Default]** It speaks through tiny handwritten paper notes. Small servo sounds are optional and muted at first. Keep lines short, and do not repeat the same one often.

**[Open]** The arm's name. Suggest a few. My other robot is called Curi, after NASA's Curiosity rover.

### Behaviour rules
- **Clumsiness belongs to autonomous mode only.** During hand control the arm must be precise and responsive, because fumbling there feels like a bug.
- It never fumbles, hides, covers or moves the resume, contact details or navigation.
- It never interrupts reading. Autonomous actions are occasional and stop as soon as the visitor interacts.
- A visible "arm, stop" button pauses it, and the choice is remembered.

### Hand control details
- It is off by default. The webcam starts only after the visitor presses a button such as "lend me your hand", next to a short explanation.
- All video is processed in the browser. It is never uploaded or stored.
- Mirror the horizontal movement so it feels natural.
- Map a small, comfortable hand area to the full page so arms do not get tired.
- Smooth the tracking (for example with a one-euro filter), and use separate thresholds for pinch and release so the grip does not flicker.
- Pieces attach to the gripper when it is close enough, to forgive webcam jitter.
- If the hand leaves the frame, set the held piece down safely and park the arm.
- If the camera is denied or missing, fall back to mouse or touch with a friendly note.

## 7. Technical direction

**[Default]** Stack: React, TypeScript and Vite. I already know React. Supabase is an option for the guestbook, and I have used it before. Use MediaPipe hand tracking for the webcam, loaded only when hand control is turned on.

**Scraps are data.** Every piece is a real HTML element driven by state, so text stays selectable and links stay accessible. Something like:

```ts
type Scrap = {
  id: string;
  spreadId: string;
  kind: "photo" | "sticker" | "note" | "tape" | "stamp" | "card";
  x: number;        // relative to the spread, so layouts can scale
  y: number;
  rotation: number;
  scale: number;
  z: number;
  locked: boolean;  // true for the resume, contact and navigation
  content: unknown;
};
```

**The arm is a separate transparent layer** above the page that lets clicks pass through. Simple 2D inverse kinematics is enough. When it grabs a scrap, the scrap follows the gripper until release, then its new position is saved to state.

**The arm only ever follows a target.** This is the key design choice. Every way of controlling it provides the same thing:

```ts
type ArmTarget = { x: number; y: number; grip: boolean };

interface TargetSource {
  start(): Promise<void>;
  stop(): void;
  getTarget(): ArmTarget | null; // null means the arm should park
}
```

Scripted behaviour, pointer, webcam hand and, later, a trained policy are all target sources. Drag, arm and hand control should share one set of functions for grabbing, moving and releasing.

**Relationship to my Canadarm project:** that is a separate project with a full physics simulation (MuJoCo in the browser), recorded demonstrations and imitation learning. Do not load MuJoCo on the scrapbook pages. The hand-tracking module should be written so both projects can use it. The simulation will later get its own page, linked from the projects spread.

**Later idea:** visitors could opt in to share the path the arm took while they decorated (coordinates only, never video), and I could train the arm to decorate by itself. Do not build this now. Just avoid design choices that would block it.

## 8. Requirements for every phase

- **Fast path for recruiters:** resume, projects and contact are reachable in one click from the first screen, without a drag, an animation or a webcam.
- **Phone:** show one page at a time, with a simpler layout and a smaller or absent arm. Scrolling must not fight with dragging.
- **Accessibility:** real headings and links, alt text, good contrast, full keyboard navigation, visible focus, and a reduced-motion version that removes page flips and autonomous arm movement.
- **Performance:** compress images, lazy-load later spreads, and load the arm and hand tracking only when needed.
- **Sharing:** page title, description and a social preview image.

## 9. Build order

**[Default]** Build in phases, and stop at the end of each one so I can review.

**Phase 1, the mini website (capped at 2 to 3 days):** cover, about me, projects, and resume and contact links. Scraps can be dragged with mouse and touch. Deployed and public. No arm, webcam, guestbook, accounts or database. Skip the other spreads for now.
*Done when:* it is live, works on a phone and with a keyboard, and a recruiter can find my resume and projects within 10 seconds.

**Phase 2, the arm:** transparent arm layer, inverse kinematics, grab and release, scripted behaviours, paper-note personality, stop button.
*Done when:* the arm can pick up any unlocked scrap, move it and put it down reliably, without blocking the page.

**Phase 3, hand control:** webcam opt-in, hand tracking, pinch to grab, fallbacks.
*Done when:* a first-time visitor can move a sticker with their hand without instructions beyond one short hint.

**Phase 4, decorating and guestbook:** sticker tray, saved local changes, the shared guestbook and moderation, plus the remaining spreads.
*Done when:* a visitor's own changes survive a refresh, and guestbook entries are shared and can be moderated by me.

I plan to work on the separate Canadarm project between phases 1 and 2.

## 10. How I want you to work with me

1. Start by summarising the idea in your own words, in 5 sentences or fewer, so I can check that you got it.
2. Ask me only the questions that block Phase 1. For everything else, pick a sensible default and tell me what you picked.
3. Propose a short Phase 1 plan with the file structure, the layout of each spread, and the list of assets you need from me. **Wait for my approval before writing code.**
4. Build Phase 1 only. Do not add features from later phases early, even if they seem easy.
5. Tell me plainly when an idea of mine will hurt usability, speed or the schedule, and suggest an alternative.
6. At the end of each phase, list what works, what does not, and every placeholder I still need to fill in.
