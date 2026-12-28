# Checking the drawing

`check_story.py` and the unit tests check the data: quotes, dates, chains, fields. Nothing there looks at
the page. These scripts do: they serve the built page (`index.html` and `media/` at the repo root) on a
free local port, open it in headless Chromium with `?debug`, and drive it through `window.__td`. Run them
after `tools/build.sh --bundle`, from the repo root. They need Node and Playwright with Chromium
(`npm install playwright && npx playwright install chromium`); `sheet.py` needs Pillow.

The page loads three.js from jsDelivr and its fonts from Google. `python3 -I tools/audit/vendor.py` fetches
the scripts once into `cache/vendor/`, each checked against the SHA-256 pinned in `vendor.json` (and checks
that `vendor.json` pins every script `src/app.html` loads); the audit browser then serves them from there.
With `TENDAYS_OFFLINE=1` nothing leaves the machine: any outside request is refused and counted as an
error, fonts aside (they change only the look).

Headless Chromium draws this page at about four frames a second, which stretches every walk, fight and
camera move (the page caps a frame's step at a quarter of a second). `events.js`, `camera.js`, `vehicles.js`,
`motion.js` and `hand.js` therefore open the page with `norender`, so that nothing is drawn, and with `clock`: the
page's time stands still but for the frames the audit plays, fifteen or thirty to the second, as fast as the machine can. They
can so take every scene whole, in a minute or two for the tour, and a busy machine changes nothing in the numbers.
They play each scene from the one before, as a reader comes to it, and never call `finish()`, which puts
everybody at their end and so hides whatever goes wrong on the way. `.github/workflows/checks.yml` runs the data checks and
every audit below this way on each push, the audits side by side.

| Script | What it checks or makes | Exit |
|---|---|---|
| `node tools/audit/smoke.js` | every scene, chosen from the timeline as a reader would: page errors, failed requests, figures, a camera or a light with a value that is not a number | 1 on any |
| `node tools/audit/events.js [--phone] [--list] [--only ID,ID]` | every scene played whole: each thing that happens in it (a march or ride, men coming up or running off, a sortie, envoys, people falling, a walk in a hall, a fight), when, and whether the camera shows it, near enough and with no house before it; how long the camera stays on one spot; and, while a fight or a marching column goes on, whether one is on the screen (half of its men, or eight) | 1 if over 5% of what happens is missed, a fight or a march is on the screen for under 60% of the time one goes on, the camera stays anywhere 8 s while something it does not show goes on, or over 5% of the scenes hold one spot longer than 16 s |
| `node tools/audit/hand.js [--phone]` | the reader's hand while a scene plays: a click, the wheel, a drag, "Follow the scene", "Watch again", the speed button | 1 on any that does not do what it should |
| `node tools/audit/crowds.js` | how the people stand in every scene, seen from its own close frame (below), but for the scenes framed down into a hall | 1 past the limits |
| `node tools/audit/frames.js [--phone]` | each scene's own bodies (those it brings in, and Reed) in the clear part of the screen the page fits its close frame to (`td.clearBox()`: left of the card, between the title and the timeline, on a desktop; between the title and the map's buttons above the sheet on a phone), and how many more stand within 24 px of its edge | 1 if more than 2% are off (5% on a phone) |
| `node tools/audit/vehicles.js` | every scene with a vehicle moving, played at its own pace: someone inside a moving vehicle's outline, the vehicle overlapping a gun, barricade or other vehicle, the vehicle held up, a vehicle still short of its end after its walk | 1 past 2.5%, 1%, 15% of samples, or any vehicle left behind |
| `node tools/audit/motion.js` | every scene where a fight is acted out, played: people on the move (coming up, running off, a sortie, stepping out of a car's way) standing in a building or walking through another body | 1 past 1%, 3% of samples |
| `node tools/audit/camera.js [--phone] [--step N]` | every scene played whole: how close the camera ends and how much of the time it is close; in each close shot, the share of its people on screen; in each and on the way between two, whether a house hides most of them; close shots the scene's time would cut short in Play | 1 if under 90% end close, over 5% of close-shot samples leave people off, over 1% have most of them hidden, or any scene cuts its shots |
| `node tools/audit/hall.js [--phone] [--only ID,ID]` | every scene in a meeting-hall, played from when the camera comes down into it: a delegate off a bench seat of its block, two people within 0.9 m, one standing on a bench or outside the hall, one in the gallery not on it, anyone not at the height of what is drawn under them (raycast against the hall's own meshes), a body Reed puts on the platform not on it, the speaker not at the reading stand; as they walk out or in, ten samples a second, someone crossing a bench, going through a wall (anywhere but the door), within 0.7 m of a person of another body standing, or within 0.5 m of another walker; anyone walking out still in the hall at the end, or walking in not in their seat; the bodies that rise, vote, cheer or hoot not those pinned for the scene in `hall-react.json`, or anyone walking out or in cheering or hooting; a walker more than 0.6 m off what is drawn under them; two in each other's arms standing in the presidium table; the scene ending before the hall's walks are done; and the camera's hall shots leaving out the hall, the way of those walking out or in, or the speaker | 1 on any seat, stand, platform, speaker, exit, react, table, short or shot finding, or past 1% bench (or the reading stand), wall or float, 3% through, 5% crowd |
| `node tools/audit/lively.js [--phone] [--only ID,ID]` | every scene with a hall, with shooting, or with a crowd Reed has doing something, for its first 24 s: how many of the people on the screen for six seconds or more, not walking and not dead, make one movement and no other; how many different movements are on the screen at once and in all; how long anyone keeps to one | 1 if over 10% never change, or over half in any scene |
| `node tools/audit/shot.js OUTDIR [--phone] ID...` | screenshots: each scene in its own close frame; `--close 110 ID[:WHO[:PLACE]]` close up over a body; `--play ID` the scene played at its own pace, the camera following | 1 on page errors |
| `python3 -I tools/audit/sheet.py SHOTDIR OUTDIR` | contact sheets, six scenes to a sheet, for looking through the whole tour | |

`crowds.js --shots DIR` saves each scene's frame as it goes, so one run gives both the numbers and the
pictures for `sheet.py`; `--json OUT` keeps the numbers per scene and body; `--only ID,ID` runs a few.

## What `crowds.js` measures

For each body within 320 m of the frame's target (gun and machine-gun crews, who stand round their gun,
left out; and in a scene whose frame looks down into a hall, the bodies outside it, behind the hall's own walls by
design, which the run counts and prints: `hall.js` audits the hall, and each body outside is measured in the scenes
that show it):

- **closer than 1.3 m**: members that near another of their body;
- **run together**: members nearer to another than 0.6 of the size the figure is drawn at, so that on
  screen the two figures merge (a figure is drawn at least twice life size, larger as the camera draws
  back, and in a crowd no wider than its room);
- **in a wall**: members whose drawn figure reaches into a building;
- **hidden**: members whose head the buildings hide from the camera;
- **in another body**: members within 1 m of a member of another body;
- **drawn short**: bodies drawn with fewer than 90% of the figures they are given (cars' crews aside).

It prints the totals, then each body where more than 30% run together, more than 15% stand in a wall
or are hidden, or two or more stand in another body. It fails if any member stands in another body, any
body is drawn short, or more than 1% of all figures run together, 1% stand in a wall, or 3% are hidden.

The scenes are taken in tour order from the first, because a frame depends a little on where the camera
comes from: the numbers repeat only along the same path. On the build after the second review's fixes,
over 131 scenes and 6,015 figures standing in the open: 26 closer than 1.3 m, 14 run together (all in
columns of fours), 22 in a wall, 289 hidden (4.8%), none in another body, no body drawn short.
`frames.js`: 38 of the 4,146 members of the scenes' own bodies off the clear screen on a desktop (0.9%), 88 on
a phone (2.1%). `vehicles.js`: 14 scenes, someone inside a moving vehicle in 0.4% of 994 samples, a vehicle
overlapping something in 0.2%, held in 8.8%, none left behind its walk. `motion.js`: 19 scenes, 0.4% of the
samples of people moving in a wall, 0.3% through another body.

After the halls (phases 1 and 2): frames 38 of 4,145 on a desktop, 93 on a phone; `vehicles.js` someone inside
0.7%, overlapping 0.0%, held 13.2%; `motion.js` 0.6% in a wall, 0.1% through; `camera.js` a median 133 m (128 of
130 within 250 m), 4 of 951 close-shot samples under 70%; on a phone a median 211 m, 12 of 438; `hall.js` 16
scenes, no finding on desktop or phone. The held vehicles rose because the hall's new records shifted the layout
seeds of the bodies after them in the data (a body's seed was then its index there), so other scenes' crowds were
laid out afresh: the truck ride's and the Kirochnaya lunch's cars were held longer. Every phase after did the same
until the seeds stopped depending on the order of the data (*Stable seeds*, below), which is why the frame, vehicle
and motion numbers in the next paragraphs move in scenes no phase touched. `camera.js`: the camera ends a median 136 m
off (128 of 130 scenes within 250 m; the other two are rides that leave the drawn city), every close shot
with at least 70% of its people on screen in all but 4 of 1,128 samples; on a phone (every other scene) a
median 215 m, 12 of 534 samples under 70%, the wide bodies seen in part.

After the City Duma's halls (phase 3): `hall.js` 20 scenes, no finding on desktop or phone (one sample in 10,863
of Spiridonova brushing the reading stand on a phone); frames 38 of 4,145 on a desktop, 172 on a phone (45 of them
the yunkers by St Isaac's in `up-the-morskaya-nov5`, off a phone's frame whenever that scene is staged on its own,
at every commit tried, and in a full run only after some scenes and not others); `vehicles.js` someone inside 1.3%,
overlapping 0.4%, held 13.3%; `motion.js` 0.7% in a wall, 0.2% through; `camera.js` a median 131 m (128 of 130
within 250 m), 4 of 913 close-shot samples under 70%; on a phone (every other scene) a median 201 m, 12 of 415.
The hall's new records moved the layout seeds again: three armoured cars patrolling the Nevsky in
`sadovaya-red-spark` drove through each other in one run and not in another (where a patrol car is depends on
the page's clock), so each patrolling car now keeps to its own stretch of the street.

After Fontanka 6 and laughter (phase 4): `hall.js` 23 scenes, no finding on desktop or phone (one sample in
11,840 of Spiridonova brushing the reading stand on a desktop); smoke 132 scenes, no error; frames 38 of 4,144 on a
desktop, 172 on a phone (as before, the Morskaya yunkers among them); `vehicles.js` someone inside 1.0%,
overlapping 0.0%, held 13.1%; `motion.js` 0.7% in a wall, 0.2% through; `camera.js` a median 128 m (129 of 131
within 250 m), 4 of 889 close-shot samples under 70%; on a phone (every other scene) a median 211 m, 12 of 430.

After the Mariinsky's Council hall and the Riding School (phase 5): `hall.js` 26 scenes, no finding on desktop or
phone (the Riding School's crossing to the left: 6 of 3,479 walking samples within 0.5 m of another walker); smoke
132 scenes, no error; frames 38 of 4,144 on a desktop, 121 on a phone (the Morskaya yunkers' 45 among them);
`vehicles.js` someone inside 0.0%, overlapping 0.0%, held 6.5%; `motion.js` 0.4% in a wall, 0.1% through;
`camera.js` a median 126 m (129 of 131 within 250 m), 0 of 863 close-shot samples under 70%; on a phone (every
other scene) a median 209 m, 12 of 414. The new records moved the layout seeds once more, so the vehicle and frame
numbers moved with them, not because anything outside the halls was fixed.

## Stable seeds

A body's seed (where its members stand and which figures they are, when its patrol sets off, the timing of its
fight, who in a hall cheers and who only rises) is a hash of who it is, its place and the id of the scene it comes
in, taken once as the page loads (`keySeed` in `src/app.html`). The few records that share all three (a body and
the part of it that walks out, or takes a pose of its own, in that scene) are told apart by their order among
themselves. Nothing else in staging draws on where a record falls in the data: what is sorted by it (who keeps
their ground first, the order on the benches) keeps its order whatever is added elsewhere.

To check it, a brief record (eight onlookers at the gate) was added to `smolny-by-streetcar`, the third scene, and
the story and the page rebuilt. It moves 2,263 of the 2,265 bodies staged in the other scenes (a body counts once
in each scene it stands in) one place down the data; every one of them kept its seed and stood where it had, with
the same figures (each scene staged in turn: positions to the centimetre, headings, figures and props). With the
index seed, the same record (tried on phase 5's data) laid out 1,887 of 2,262 afresh, in 128 of the other 130
scenes. The record was then taken out again.

The change laid out every scene afresh, once. Just before it (after the records for parts of bodies, which had
moved the index seeds again) `crowds.js` failed, 484 of 6,010 figures hidden (8.1%), and `motion.js` had 0.8% in a
wall. After it: smoke 132 scenes, no error; `crowds.js` 22 run together, 16 in a wall, 446 hidden (7.4%), none in
another body, none drawn short; frames 38 of 4,144 on a desktop, 148 on a phone (the Morskaya yunkers' 45, and 30
yunkers at the Telegraph Agency in `yunkers-take-hotel-agency`); `vehicles.js` someone inside 0.0%, overlapping
0.7%, held 8.1%; `motion.js` 0.3% in a wall, 0.0% through; `hall.js` 26 scenes, no finding on desktop or phone;
`camera.js` a median 125 m (129 of 131 within 250 m), 0 of 862 close-shot samples under 70%; on a phone (every
other scene) a median 199 m, 66 of 66 within 360 m, 0 of 413. These are what this layout happens to give, no better
in kind than the old: hidden is 34 figures from its limit. What has changed is that they now move only with an edit
to the scene they are in.

Then two fixes, one for what the new layout showed and one for an older fault. The overlapping was Reed's car
leaving Smolny through the Red Guards' fire at its gates (`sailors-train-moscow`): nothing kept a fire off a
vehicle's route, so it lay wherever the seed put it. A fire is now lit 6 m off the line of every route a vehicle
drives in its scene, as people lying flat already keep. The older fault is the Morskaya yunkers.
`up-the-morskaya-nov5`'s close frame looks down the Nevsky (the scene's place lies in a street), and the yunkers
stand 480 m up the Morskaya, across the line of sight. On the audits' 390 × 844 phone the clear part runs 9.8°
above the point the camera aims at and 7.5° below it. The first fitting pass only slides the target toward whoever
is left out and draws back; sliding drops the near crowd under the map's buttons, so it kept the first frame. In
this build that frame was the same whichever way the camera came (the street's axis fixed its heading) and left the
yunkers out every time; in earlier builds it varied with the scenes staged before. Now a frame that still leaves
one of the scene's own out turns to look toward it over the place, and searches where to aim, how far back and how
steeply for the nearest view that takes in the most of them. It is kept only if it leaves fewer out, and it does
not depend on the way the camera came. The Morskaya view is from 900 m, up the street, the column small near the
top of the picture; staged on its own, the scene now leaves none of its 125 out.

After both: smoke 132 scenes, no error; `crowds.js` as above; frames 38 of 4,144 on a desktop, 70 on a phone (the
Morskaya and Telegraph Agency yunkers in; the truck ride's sailors, the Red Guards on the Nevsky in
`broken-stucco`, the sailors retaking the Telegraph Agency and 8 of the storming's 60 still out); `vehicles.js`
someone inside 0.5%, overlapping 0.0%, held 7.5%; `motion.js` 0.3% in a wall, 0.0% through; `hall.js` 26 scenes, no
finding on desktop or phone; `camera.js` a median 125 m (129 of 131 within 250 m), 0 of 863 close-shot samples
under 70%; on a phone (every other scene) a median 202 m, 66 of 66 within 360 m, 0 of 413.

Then the camera's heading judged from where it ends (`closeFrame` in `src/app.html`). It had taken the first heading
from which most of the people showed as the search began, then drawn back and moved its target to fit everyone in
without looking again; in `hotel-agency-recaptured` 22 of the 24 sailors the scene brings in stood behind the hotel
they had just retaken. Each heading, in the same order, is now fitted (the turn above included) and judged from
where the camera ends, at the size the figures are drawn there: it passes if most of the people show, none of the
scene's own bodies is more than half hidden and all of them are on the screen, else the best is kept. `hiddenBy`
samples every 1.5 m for its first 30 m. And `crowds.js` leaves out the bodies outside a hall in the 24 scenes framed
down into one: they had counted as hidden behind the hall's own walls, 428 figures, which is what took it to 8.1%.
With that, the two hall scenes put in Reed's order (the old Executive Committee out before Zinoviev is hooted; "the
rest of the assembly tried to yell them down" at Tchernov's return) and the Alexander Hall's shot over the rows
raised above the Duma's wing: smoke 132 scenes, no error; `crowds.js` 234 of 5,582 figures hidden (4.2%; the scenes'
own 110, none of their bodies more than a third hidden, where 168 and the sailors above), 22 run together, 16 in a
wall; frames 38 of 4,144 on a desktop and 38 on a phone, the truck ride's sailors and `broken-stucco`'s Red Guards
on both (the Morskaya yunkers are in on a phone, near the top of a 900 m view up the street, too small there to
read as a column: Play's close shots are where they are seen); `vehicles.js` someone inside 0.0%, overlapping 0.0%,
held 7.9%; `motion.js` 0.3% in a wall, 0.0% through; `hall.js` 26 scenes, no finding on desktop or phone; `camera.js`
a median 126 m (129 of 131 within 250 m), 0 of 860 close-shot samples under 70%; on a phone (every other scene) a
median 208 m, 66 of 66 within 360 m, 0 of 414. A few scenes trade a little visibility for less turning: in
`vladimir-prisoners` 26 figures are hidden, where 3 were, the Red Guards' near the school and the corner party's,
all of them bodies from earlier scenes.

The last two frames that left out a body of their own were not the camera's. The truck ride was pinned at Znamensky
Square, half way along it, with its sailors' line 1.9 km on at the Kazan Bridge (the page never showed that frame: it
follows a long ride and, with nobody at the scene's place, stays where it ends); it is now placed where the ride
ends, as every other scene of a ride of Reed's is. And `broken-stucco` brought in the Red Guards "squatting around
fires" on the Nevsky, 1.2 km from its quay; they now come in with `salvation-formed`, on Reed's walk to the Duma,
seen before the camera goes down into the hall. After that: frames 0 of 4,144 on a desktop and 0 on a phone (at a
phone's edges, the truck ride's sailors and the Red Guards by the Duma); `crowds.js` 268 of 5,613 figures hidden
(4.8%: the Red Guards' seed now comes from the scene they enter in, so they and the Duma crowd beside them are laid
out afresh, and in `duma-besieged-crowd` 49 of the crowd's 240 are hidden where 22 were); `hall.js` 26 scenes, no
finding; `vehicles.js` someone inside 0.0%, overlapping 0.0%, held 8.1%; `motion.js` 0.3% in a wall, 0.0% through;
`camera.js` a median 127 m (129 of 131 within 250 m), 0 of 861 close-shot samples under 70%; on a phone a median
208 m, 0 of 413.

Then the frames' edges. Every body of a scene's own was on the screen, but on a phone many stood hard against its
edge, their labels cut by it: the page skipped centring the scene's own in the clear part on a phone, fitted a body
narrower than 20 m by its middle alone (the storming's Red Guards, packed round the column's pedestal, are 17 m
across and a third of a phone's width), took its edges along the streets' axes only (from a heading at an angle the
one furthest out on the screen is often a diagonal one), and let its last pass, drawing toward the bodies still
standing from earlier scenes, push the scene's own to the edge; and a scene with no close frame (Peter-Paul coming
over, told at Smolny) opened on a view that did not take in the body it brings in at all. Now the scene's own are
centred on a phone too, every body of more than three is fitted by its middle and its eight furthest members, the
camera draws back a step at a time (as far as its limit) until none of them is within 24 px of the clear part's
edge, the last pass may not bring one there, and the opening view takes in the bodies the scene brings in.
`frames.js` now measures against the clear part the page fits to (`td.clearBox()`, below the title and above the
timeline or the buttons, where it had counted the whole height of the screen) and counts those within 24 px of its
edge. Measured that way, before and after, in tour order: on a phone 44 of the scenes' own members outside it and 299
at its edge, now 0 and 92; on a desktop 16 and 107, now 0 and 53. Those still at the edge are the scenes whose own
span more than the camera's limit takes in (the guns at Smolny's door with its gates and street-corner, at 900 m on a
phone; the Morskaya yunkers, up the street from the corner) and Peter-Paul's opening view, 19 km out, where everything
is a speck. The rest of the suite: smoke 132 scenes, no error; `crowds.js` 270 of 5,613 hidden; `hall.js` 26 scenes,
no finding; `vehicles.js` someone inside 0.0%, overlapping 0.0%, held 9.1%; `motion.js` 0.3% in a wall, 0.0%
through; `camera.js` a median 127 m (129 of 131 within 250 m), 0 of 862 close-shot samples under 70%; on a phone a median 208 m, 0 of 413.

Then the people behind the houses in the wide opening views. The view had been judged by five members of each body,
and only of bodies near its middle, so a crowd half hidden round a corner passed. Now it is judged by up to 24 of
each, of every body the view takes in; and where some are still hidden, the camera tries a turn or a steeper look
from the same distance, drawing back by up to a fifth past its usual limit, and keeps it if more show and no more of
the scene's own stand off the screen or against its edge. `crowds.js` went from 270 of 5,613 hidden (4.8%) to 59 of
5,638 (1.0%), and its limit from 8% to 3%. Of those left, 19 are the Committee's men at the Telegraph Agency, a street
from the scene that shows them, and 17 a corner of the 240 at the besieged Duma. On a phone, counted the same way, 63
of 5,578 (1.1%). The rest of the suite on that build, which also has the Baltic and Warsaw stations: smoke 132 scenes,
no error; frames 0 of 4,144 off on a desktop and a phone, 12 and 40 at the edge; `hall.js` 26 scenes, no finding on
desktop or phone; `vehicles.js` someone inside 0.4%, overlapping 0.0%, held 9.2%; `motion.js` 0.2% in a wall, 0.0%
through; `camera.js` 129 of 131 within 250 m, 0 of 812 close-shot samples under 70%; on a phone all 66 within 360 m,
5 of 390 (the Warsaw Station's own mark, off the side of its view; mended after, 0 of 24 in the two stations' scenes).
Choosing a scene holds the page about as long as before (a median 34 ms here, the worst 0.1 to 0.2 s).

On one build the numbers still differ a little from run to run, since the audits sample the page's own clock: on
phase 5's build `vehicles.js` gave held 6.5% in one run and 7.3% in another, someone inside 0.0% and 0.4%. And in
an assault (`assault` in the data) who runs, where to and when are drawn from `Math.random`, not from a seed, so
`motion.js` differs between runs of the same build even along the same path.

Then what the camera misses. Watching the tour one sometimes sat looking at a square while the thing Reed tells of
happened in the next street, and none of the audits said so: they measured the frames, not the events. `events.js`
does. On the build before, of the 100 things that happen in the tour's scenes the camera missed 23
(24 on a phone), it stood 8 s or more on one spot with something going on elsewhere in 10 scenes, and in 128 of the
131 it held one spot longer than 16 s. The walks, the arrivals and the fight of a scene had all begun at once, with one
camera to see them; bodies with no route took up to 28 s to arrive; Reed's own walks were not followed; one turn of the
wheel, or a click, stopped the direction for good; and after its last planned shot the camera stayed where it was. Now they go
in turn, the camera goes with whoever moves, and it goes round again when it has shown everything. After it, on a desktop
and on a phone: none of 102 missed, no scene with the camera standing by while something goes on elsewhere, none with one
spot held longer than 16 s; what happens is on the screen 89% of its time (it was 65%), and what goes on for a whole scene
(a fight, a column passing) a little over half.

The limits alone would have let three things by. With one scene under the 5% that may be missed, the storm at the Vladimir
school was seen for a third of its falls, some runs for none: its waves broke on a clock of their own and on any side of
the building. They now wait for the camera, and those on the side it sees run first. Seven scenes on a phone (5.3%) still
held one spot: two shots running came out alike, since "from another side" was judged by the place's last shot and not by
what was on the screen. And the wide view of a scene kept its people in the clear part of the screen only from some
headings (`peter-paul-comes-over` lost its garrison under the timeline, 0.6% of all members and all of that scene's); it is
now fitted from whichever way the camera comes, tried from eight headings in every scene.

In the same build the opening view takes one more step, counting everybody and not one in so many, from a little further
round or steeper: `crowds.js` 11 of 5,663 figures hidden (0.2%), where 59 were, and on a phone 12 of 5,603, where 64 were.
The people of the next scene are stood in their places while this one plays, and the test of whether a house hides a point
is quicker, so choosing a scene after six seconds on the one before holds the page a median 8 ms here (it was 36) and 70
at worst (about 180); on a phone's screen 8 and 87 (about 185 at worst). Everybody stands where they stood before, in all
132 scenes. The rest of the suite: smoke 132 scenes, no error; frames 0 of 4,144 off on a desktop and a phone, 12 and 62
at the edge; `hall.js` 26 scenes, no finding on desktop or phone; `vehicles.js` someone inside 0.1%, overlapping 0.0%,
held 5.8%; `motion.js` 0.2% in a wall, 0.0% through; `camera.js` 128 of 131 within 250 m, 0 of 934 close-shot samples under
70%; on a phone 126 of 131 within 360 m, 4 of 930.

Then what goes on for a whole scene: a fight, a storm, a column on the march. `events.js` now also says how much of the
time one of them is under way the camera shows any of them, half of its men or eight; a column counts only while it
marches, and the same body at two places is two things (so 106 things, not 102, on either build). Before: 63% of the time
on a desktop, 65% on a phone; now 76% and 75%. Each fight or march by itself is seen 71% of its time (59 and 62%), or by the
old measure, half of its men, 63 and 69% (55 and 58%). Still none of the 106 missed, no scene with the camera standing by,
none held over 16 s, and the scenes no longer (26.7 s). It took a shot that goes along with the head of a march, a look
at each side of a fight in turn, a march out of Reed's way that sets off when the camera turns to it, and a storm that
waits while the camera is at another building. Tried and dropped: a shot of every second body that fires, which at the
Vladimir school left the ring round it for nine men in a side street. The weakest are `vladimir-sortie` and
`up-the-morskaya-nov5`, each about half: two sides, or two places, and one camera. In the sortie the time for those who fire
is taken from the yunkers driven back, on a desktop in view 8.8 of their 18 s, where nearly all was.

And a click with no warning, 0.4 s after the last one or to a scene far off, for which nothing was laid out ahead. The page
was held a median 26 to 32 ms, on a phone's screen up to 150; now 6 or 7, a tenth of the clicks over 13 to 18, at worst 82
(`duma-besieged-crowd`, where the search for the opening view is long). Part of it is moved, not saved: the people are
laid out when the button goes down, a median 4 or 5 ms and at most 27, before the click; from the keyboard both come at once.
These are this machine's times, and a real phone is slower. Everybody stands where they stood in 130 of the 132 scenes. The
other two are changed on purpose: in `state-of-siege` the prisoners go in the middle of the company, unarmed, and in
`council-dispersed` the soldiers march up behind the sailors, not into them. The rest of the suite: smoke 132 scenes, no
error; crowds 10 of 5,683 figures hidden, 11 on a phone; frames 0 of 4,144 off on either, 12 and 92 at the edge; `hall.js` 26
scenes, no finding on either; `vehicles.js` someone inside 0.1%, overlapping 0.0%, held 5.4%; `motion.js` 0.2% in a wall,
0.0% through; `camera.js` 128 of 131 within 250 m, 0 of 947 close-shot samples under 70%; on a phone 126 of 131 within
360 m, 3 of 950.

Then `duma-besieged-crowd` by itself, the slowest of them. The 82 ms above was one click, and one click says little here: what
it costs depends on the side the camera comes from, since from some sides the first view leaves a few people behind a
corner and hundreds more are tried. From 16 sides, three times each, old and new builds in turn: the click held the page a
median 19 ms and 68 at worst, now 9 and 21 (on a phone's screen 23 and 48, now 10 and 21). On a page just opened, where
nothing is compiled yet, 30 and now 16, and the press before it 25 and now 16. Nothing was left out for it: a house is held
against the whole of a line of sight once, not at each of its points; a heading is judged when the search comes to it, not all
24 beforehand (1,650 lines of sight, now 195); and whoever the last view hid is asked about first in the next, so that a view
no better is given up at once. The other scenes gain too (`up-the-morskaya-nov5` from a median 28 ms to 10): over the whole tour, one click a scene, the slowest
was 73 ms and is 27, on a phone's screen 62 and now 44 (`zagorodny-homecoming`). The results are the
same: 34,045 figures in 132 scenes to the last digit, the opening view of every scene from 16 sides on a desktop and a phone to
the centimetre, and 5.2 million random lines of sight, most of them with a hall open.

Then `zagorodny-homecoming`, slow in two places that have nothing to do with each other. When the button goes down, the crowd that
watches the march is placed: the page measured from every spot of open ground to every point of the way near it, and now measures
only where the answer matters. That held the page a median 23 ms, now 11 (`peace-land-flag` and `road-to-the-front`, which have such
a crowd too, gain a third or less). At the click, on a phone's narrow screen, the search for the last few hidden people asked who
is hidden in hundreds of views it then threw out for putting the scene's own people off the screen; it asks the second first,
and a line of sight is tried first against the house that blocked it last time (27,887 lines of sight, now about 5,700). A median
39 ms and 65 at worst, now 19 and 32; on a desktop, where the search was short, 8 and still 8 or 9. Six loads from 16 sides, the old
build, a copy of it and the new one in turn: the two old ones differ by up to 2.5 ms, so a smaller gain or loss says
nothing. The slowest click of the tour is now `up-the-morskaya-nov5`, 28 to 39 ms coming from the scene before.

The results are again the same, and this time the people are compared walking too: with the page's clock set to the same second
at every load, every figure at 0, 2 and 6 s into each of the 132 scenes, to the last digit; the 4,224 opening views, to the centimetre;
and 5.6 million lines of sight, 870,000 of them aimed at corners and along walls. (Without the clock set, the old build
differs from itself: a comparison needs that control first.)

Then the meetings and the fights made livelier: 152 movements where there were 48, each person going from one to the next, and close
shots among those who fire, at whoever speaks and at those who listen. `lively.js` on the same 53 meetings, fights and street crowds, before
and after: 68% of 4,856 people made one movement and no other, now 2.4% of 5,070; a median 7 to 8 movements on the screen at once, now
14 to 15; the longest anyone kept to one, 10 to 12 s, now 5 to 6. (Those with something to do beyond standing about: a rank at order arms still
stands still, and should.) The rest of the suite: smoke 132 scenes, no error; crowds 10 of 5,934 figures hidden; frames 0 of 4,395 off on a
desktop and a phone, 12 and 91 at the edge; `hall.js` 26 scenes, no finding on either; `vehicles.js` someone inside 0.1%, held 5.5%; `motion.js` 0.2% in a
wall; `events.js` 106 things, none missed on either; `camera.js` 2 of 969 close-shot samples under 70% on a desktop, 1 of 966 on a phone. A click
costs what it did (a median 5 ms, 19 at worst), and so does a frame (under a millisecond without the drawing).

The film of `relief-fired-on` then showed what no audit asked: a roof slid before the camera as the relief was shot down. A shot was tried for houses
only as it began, not as it went along with people, drifted, was moved clear of the card, or flew to the next. All four are tried now; where a roof
is in the way of a flight the camera goes up first, turns above it, and comes straight down. `camera.js` measures it: most of a shot's people
behind a house in 28 of 1,227 samples before, 4 of 1,229 now, and 4 of 1,228 on a phone (envoys going round a corner, men going indoors, a moment of a flight).

Then two scenes by hand. On a phone's narrow screen 40 of the 120 people of `road-to-the-front` were off the clear part of the screen in one
shot. The fault was not the camera's: the women with spades had been set as onlookers along 240 m of pavement, where Reed has them on the road
with the rest ("all these, coming and going, trudged through the whitened mud"). In the throng, none of the 120 is off. No audit
said so: `frames.js` looks at one frame of each scene, its close one, and this was a shot after it. And in `looting-stopped` the yunkers, who stood about armed among the Red Guards, are disarmed and
let go. The wide shot of that scene on a phone had the Alexander Column down the middle of it: a side with the column between counts for less now.

`shot.js --film ID` takes a scene as it plays (at 2, 6, 10, 14 and 18 s): the way to look at a fight.

These numbers say where to look, not that a scene is right: a body can pass every test and still stand
where Reed does not put it. Look at the sheets as well.
