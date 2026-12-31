# Action Plan

From the playtest feedback of 2026-12-30. "Wanted" is what the family asked for. "Draft" is Claude's suggestion and still needs a yes. Nothing here is built until it is ticked.

Do the steps in order. Most of them change the same file (`GameScene.ts`), so working on them side by side would cause clashes.

## Step 1: Quick fixes and balance (built 2026-12-30, being tested)

Every mode:
- [x] **Faster start:** 600 to 720 (phones 475 to 570). Speed power-ups add 10% each instead of 15%, so the top speed stays about the same.
- [x] **Mouse mode is gone.**
- [x] **Keys:** F = hammer, G = hypno, shown under each power-up. J and K do the same for people who fly with WASD. See how it feels.
  - [ ] Check on a real MacBook that two arrows + space + F all register together.
- [x] **Wave label:** WAVE big on top, level small below it.
- [x] **No aliens in level 1.**
- [x] **First boss easier for everyone,** and a bit more in math mode. The first try was too easy, so it's now in between.
- [x] **Power-ups float** instead of sitting still, in every mode.
- [x] **Boss balance:** hammers take less off later bosses, and bosses from level 2 on have 25% less health.
- [x] **The boss's leftover zombies explode with it,** in every mode. Aliens stay for cleanup.
- [x] **Nothing can hurt you once the boss is beaten,** until the next level.
- [x] **Mountains soak up shots** instead of bouncing them.

Math mode only:
- [x] **Power-ups drift 40% slower,** so they stay on screen longer.
- [x] **You keep your power-ups when you die,** and when you revive.

## Step 2: Test and publish

- [x] Play it, fix what comes up, then publish when the family says so (v0.12, 2026-12-31).
- [x] The `math_grade` column is in Supabase, and the leaderboards start fresh (`SEASON` 3).
- [ ] Before math mode goes to schools (not needed yet, decided 2026-12-31): let kids **pick** a made-up name instead of typing one, because the board is public and a child may type their real name. (Draft)

## Step 3: Ship movement

- [ ] Wanted: you can clearly see the ship lean when it moves, and its outline changes. Better ship visuals overall.
- [ ] Draft: five drawn poses from hard left to hard right, with the wings getting narrower as it leans, longer flames when speeding up, and small side jets. Drawn so that new ships (step 6) get all of this for free.

## Step 4: Fly-in formations and more waves

- [ ] Wanted: zombies fly in as organized groups, circling and waving, mostly from the top and sides. Different patterns, some only for certain zombie types, mixed with random ones. More waves per level.
- [ ] Draft patterns: snake, loop, two streams that cross, V shape, spinning ring, zigzag, curtain, and a spiral that closes in on you.
- [ ] Draft by type: runners in a fast conga line, dodgers in a zigzag, shield zombies as a wall with spitters behind, robots dropping in slowly and heavily, a thief swooping in alone.
- [ ] Draft mix: top 50%, sides 40%, bottom 10% (none in level 1). About two thirds in formation, one third random.
- [ ] Draft rules: you can shoot them while they fly in, arrows show where they will come from, and clearing a whole formation gives a bonus. At the end of the path they break up and attack like now.
- [ ] Draft: 8 shorter waves per level instead of 5, with about 20% more zombies in total.
- [x] First four patterns built 2026-12-30: snake, loop, crossing streams, V.
- [x] After trying them (2026-12-30): no route lines, much faster, straight on to the attack, more zombies in the slow patterns, zigzag, ring and wall added, each type has its own favorite pattern and its own way of attacking, zombies take 2 to 3 shots, more ammo. Next: play it and tune.
- [x] 2026-12-31: zombies spread out and take their own paths after the fly-in, and are faster; they avoid the very bottom; formations wobble a little; Runner takes one good shot; first boss has 60% more health.
- [x] 2026-12-31, second round: zombies stalk you everywhere, from the sides and above; level 1 is a bit faster; you can fire between waves; the ship glows in the Mothership's beam.
- [x] 2026-12-31, third round: power-ups follow a schedule per level instead of a chance per kill, fewer hammers, weaker homing missiles, zombies get tougher from level 3; hypnotized zombies always run out of time; first boss 10% faster.
- [x] 2026-12-31, fourth round: new boss order with health that climbs, bosses stay off the bottom, chips are solid during the Taco Tornado, asteroid field waves (2 in every 10 levels, from level 6).
- [ ] Still to do: a bonus for clearing a whole formation, more waves per level.
- [ ] Raise the score limit in `supabase/setup.sql` (25,000 per level), and start a new season.

## Step 5: Three modes

- [x] **Campaign:** levels with a boss at the end, as far as you can go. The only mode with a leaderboard (math and normal stay separate).
- [x] **Boss mode:** fight any boss you have reached in Campaign.
- [x] **Infinite mode:** the old Training mode, with asteroid fields in about 10% of the waves.
  - [ ] Draft: 3 lives, harder and more chaotic until you die, and it remembers your own best.
- [ ] Draft: math problems in Boss mode and Infinite mode too.
- [x] New main menu around the three modes.

## Step 6: Coins, ships and drones

- [ ] Wanted: every mode earns something you save up to upgrade your ship, buy new ships, and buy drones that fly along with you.
- [ ] Name: **Brains** or **Brain Bucks** (they like the idea, final pick later).
- [ ] **Upgrades count in Campaign and for the leaderboard** (decided 2026-12-30), as long as you earn them by playing. High scores should take high skill and high power together, so no upgrade can replace skill.
- [ ] **The leaderboard shows which equipment** each score was made with (decided 2026-12-30).
- [ ] Saved on the device first. Accounts (step 7) carry it to other devices.

## Step 7: Accounts

Explore and agree on the design before building anything.

- [ ] Wanted: play as a guest or signed in.
- [ ] **Normal mode:** sign in by email, no password. Draft: the email has a link **and** a 6-digit code. On an iPad the link may open in Safari instead of the game on the Home Screen, and a code works everywhere.
- [ ] **Kid mode, like Boddle.** Draft: a grown-up signs in by email and makes a profile for each child: a made-up name, a character, and a secret of 4 pictures. The child signs in with those, or the grown-up taps Play next to their name. No email, real name or birthday from the child.
- [ ] Guest progress moves into the account at first sign-in.
- [ ] Needs an email-sending service (Supabase's own one sends only 2 emails an hour), a privacy page and a way to delete an account.
- [ ] Check the US rules for children's privacy (COPPA) before kid accounts open to people outside the family.

## To do, no date yet

- [ ] **Island design:** think about how the islands look and feel in general. Probably okay, but worth another pass.
- [ ] Drag controls test for touch screens.
- [ ] Nuke power-up.
- [ ] **Ultra hardcore mode,** with shots bouncing off the mountains. The bouncing is still in the code.
- [ ] **Leaderboard for newcomers,** or one that compares you with people at your own stage, to encourage them.
