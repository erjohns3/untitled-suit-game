# Untitled Suit Game (prototype)

Four kids in one suit. One is the head, two are the arms, one is the legs. Try not to get noticed.
Gamepads only: up to four, on one screen or online.

## Run it

    npm install
    npm start

Open http://localhost:3000. Everyone presses any button to join, then someone presses Start.
Click the page once to turn the sound on (browsers insist).

- Bumpers swap jobs with another player.
- D-pad left or right picks the level.
- With fewer than four gamepads, jobs are shared out between them.

## The office (first person)

Everyone sees through the suit's eyes. Six jobs are on the checklist (top button shows or hides it):
three deliveries, plus typing, the copier and the whiteboard, which need both arms doing different things.

| Job | Control |
| --- | --- |
| Head | Stick looks around and turns the body. D-pad answers Thaddeus |
| Legs | Left stick walks forward, back and sideways |
| Arms | Stick swings in and out, and up and down |

To pick something up, both hands must squeeze it from either side at the same height. Drift apart and it drops.

## The roof (side view)

Lay and nail three shingles without toppling.

| Job | Control |
| --- | --- |
| Head | Stick leans to keep balance. D-pad answers Thaddeus |
| Legs | Stick walks and climbs the ladder |
| Left arm | Stick reaches, bottom button grabs or lets go |
| Right arm | Stick reaches, bottom button fires the nail gun |

## The disco (third person)

Copy the neon man on the wall before his bulbs run out. Each limb is in its player's colour, and turns white when it is right.

| Job | Control |
| --- | --- |
| Head | Stick leans. D-pad answers Thaddeus |
| Legs | Stick walks in any direction. Stand on the bright tile |
| Arms | The arm points where the stick points |

## Suspicion

Every mistake bumps the bar, and mistakes close together stack up. Behave and it fades. The dubstep
drops when Thaddeus gets suspicious, then swells and speeds up as the bar nears the red. Fill it and he chases you:
reach the green light before he gets you.

## Online

Open "Play online instead", take a job each and share the link. Everyone needs a gamepad.
Friends on the same Wi-Fi use the "Same Wi-Fi" address the server prints (Windows may ask to
allow Node through the firewall). Friends elsewhere need it hosted somewhere that runs Node and
allows WebSockets; it reads its port from `PORT`.
Many browsers only allow gamepads on localhost or https pages, so the plain Wi-Fi address may not see them.

## Code

- `sim.js` (roof and shared rules), `office.js`, `dance.js`: the rules, with difficulty settings (`TUNE`, `OFFICE`, `DANCE`) at the top
- `server.js`: rooms and networking
- `public/world.js`, `public/office-world.js`, `public/dance-world.js`: level layouts and dance moves
- `public/scene.js`, `public/office-scene.js`, `public/dance-scene.js`: the 3D look
- `public/client.js`: gamepads, views and menus
- `public/music.js`: the dubstep, generated live; `CUE` sets how suspicious Thaddeus is when it drops
- `npm test`: robot crews play every level
