> Older plan, for the paper-style room. The newer one, realistic and at night, is in [demo/](../demo/README.md).

# The room: an optional 3D mode

Decided by Adelynn on 2026-12-21, after BRIEF.md and PLAN.md. Where they differ, this file wins.

## Decided
- The normal site ships first and works on every device. The room is an extra: 3D, desktop only, off until the visitor
  switches it on. The site always opens in normal mode.
- Until it is ready, the normal site shows it as under construction.
- The room is a desk with the closed journal on it, and later a sketchbook, a travel album, books Adelynn has read, and
  easter eggs. Clicking the journal opens it.
- A lamp turns the light on and off. In the dark it has a Five Nights at Freddy's mood.
- Percy is the robot arm on the desk. Leave something away from its home and Percy picks it up and puts it back. Percy
  also waves at random, which is meant to be slightly creepy.
- Webcam hand control comes later: pinch to grab, hand to point.

## Defaults
- Three.js with React Three Fiber, loaded only when the room is switched on.
- Opening the journal: the cover opens in 3D, the camera leans in, then the existing HTML journal takes over, so text
  stays sharp and links keep working.
- Percy's motion uses damped least-squares inverse kinematics, ported from Adelynn's own
  `~/understudy/understudy/controller.py`. No physics engine unless the prototype proves it is needed.
- Tidying: wait a few seconds, look, pick up, put back, then one unnecessary tiny adjustment. If the visitor grabs the
  object, Percy resists for about half a second and lets go.
- In the dark the cursor is a flashlight. Percy moves only outside the beam and freezes when lit.
- Creepy-cute. No jump scares, no flashing, no sudden sound.
- Simple papery shapes that match the scrapbook. Outside models only with an open licence, recorded in the repo.
- Resume, Projects, Contact and a way out stay visible and usable in the room.
