# claude.md

## Context

This repository is the SMASH website, live at https://smash.studio. It is public: no client
papers, budgets, unreleased work or private notes in it.

- `web/`: the site (Eleventy; `npm run dev`). A push to `main` deploys it.
- `web/projects/<slug>/data.md`: one project with its pictures beside it. Only `smash: true` projects are on the site.
  The rest came from Jonas Johansson's portfolio, so their texts are in his first person; a SMASH project is told by the studio.
- `.pages.yml`: the same content, editable in Pages CMS. A new field needs adding there, or the CMS drops it.
- The identity (the marks, the identity page, its files) is its own repo, `jonasjohansson/smash-identity` (cloned beside
  this one), at https://identity.smash.studio. It loads the mark's code, the lock, the fonts and the logo from this
  site, so those change here. CM.SUPPLY's material is out of both (2026-12-06).
- The SMASH typeface is made in smash-identity (Jonas, 2026-12-07): its Glyphs file there is the master, and its
  `scripts/typeface-build.py` copies the built font here, `web/src/typeface/SMASH-VF.ttf`. Never edit the font here.

Brand, as decided:

- The original mark stays, unchanged. What it says and how a version is judged: `files/brief.md` in smash-identity.
- Black and white; the mark's live version carries the variation.
- The site: warm brown and SMASH yellow, with the mark over the film (`web/src/css/main.css`).
- Titles and headings in Druk, licensed (Jonas, 2026-12-06: "we have it all"): Heavy from the trial's outlines, what
  they lack from the licensed web build, Å Ä Ö from Anton (`main.css`). Anton is Druk's stand-in where Druk can't go
  (Google Slides, Docs). Project titles over their heroes in the studio's own SMASH typeface.
- The body face: Neue Montreal (Jonas, 2026-12-06: "we like it"); the longer texts in Season Mix. Both need web
  licences before launch. Library fonts stay on our machines, never in the repo.

The rest of this file is the strategic guide for the site's content and tone.

## About SMASH

SMASH is a creative studio working at the intersection of art, design, technology, and spatial experience.

The studio creates interactive installations, projection mapping, immersive environments, and digital experiences that transform spaces and invite participation.

SMASH combines artistic vision with real-world execution.

In Jonas's words (2026-12-07): "SMASH is an artistic experience design studio, working with narrative, cutting
edge technology and physical craft, tactile design and interaction, bringing people together around audiovisual
fireplaces and stories." The landing's introduction is built on it.

SMASH is not a content studio. It designs an experience from start to finish (the idea, what people do in it, the
space, the technology) and has the hard skills to build it itself: photogrammetry and 3D scanning, 3D design, game
design and real-time engines, virtual production, motion capture, interactive systems, electronics and software
(Jonas, 2026-12-07). Keep this in mind when writing: never reduce the studio to "making the content" for someone
else's idea. Do not paste the list of skills into the site's copy; let the projects and How we work show them.

## North star

The website should make visitors feel that SMASH turns spaces into living experiences.

It should communicate that SMASH is not just producing visuals or technical systems, but creating memorable spatial experiences shaped by emotion, interaction, transformation, and storytelling.

## What the website must ultimately achieve

The future website should:

- clearly express who SMASH is
- showcase selected work with clarity and impact
- position SMASH as a premium creative partner for ambitious experiential work
- communicate both artistic ambition and delivery capability
- attract the right commissions, collaborators, and cultural or commercial partners
- feel distinctive to SMASH rather than interchangeable with other studios

## Brand truths

These principles should guide all research, writing, concepting, and strategic decisions.

### 1. Experience comes first
Technology is a medium, not the message.

### 2. Interaction should feel meaningful
Avoid gimmicks. Favor intuitive, playful, emotionally rewarding participation.

### 3. SMASH transforms how places feel
The work is not only visual. It changes atmosphere, behavior, and emotional response within a space.

### 4. Artistic quality and execution matter equally
SMASH should feel visionary, but also credible, thoughtful, and capable of delivering complex real-world work.

### 5. The work should feel open and human
Even when technically advanced, the audience experience should feel accessible and inviting.

### 6. Project storytelling matters
Do not reduce projects to tools, effects, or visuals. Explain the idea, the context, the audience experience, and the transformation created.

## Research guidance

When analyzing references, ideas, structures, or patterns, prioritize:

- clarity
- emotional resonance
- distinctiveness
- spatial thinking
- meaningful interactivity
- strong project storytelling
- credibility
- elegance without generic luxury language
- inspiration grounded in purpose

## Tone of voice

Use language that is:

- clear
- confident
- warm
- intelligent
- visually evocative without becoming vague
- premium without sounding corporate
- specific rather than inflated

Avoid:

- generic agency language
- empty buzzwords
- exaggerated claims
- trend-driven phrasing
- overly technical explanations unless context requires them
- art language that becomes obscure or inaccessible

## Anti-goals

Do not let the website drift into any of the following:

- a generic creative agency portfolio
- a cold technology showcase
- a motion-heavy site with little clarity
- an over-written art manifesto
- a collection of pretty images without project meaning
- a trend-led design exercise disconnected from SMASH's actual strengths
- a service list that flattens the emotional and spatial nature of the work

## Decision tiebreaker

When in doubt, choose the direction that best reflects SMASH as a studio that creates poetic, participatory transformations of space through art and technology. Prefer specificity over abstraction, and real project evidence over theoretical positioning.
