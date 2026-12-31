# Sound & Music Prompts

Save files into `assets/audio/` with the names in [`assets/README.md`](../assets/README.md).

## Music: the game's own tunes, polished (being tested)

Nothing from Suno beat the built-in music, and Suno refused every menu file we uploaded because it "matches an existing recording". So the current plan is to polish our own tunes in code (`SONGS` in `src/audio.ts`). The rules: keep every note, the speed, and the short, hypnotic staccato; don't add drums; each one builds over four rounds.

- **Menu:** a big echoing hall, high ringing notes, then low swells.
- **Level:** a fuller bass, an echoing melody, then soft swells.
- **Boss:** loud and in your face, with a snarling bass and a melody with a nasty edge, then a dark chord held underneath.

Before and after recordings are in `design/music-reference/`, on the family Mac only (`*-original.mp3`, `*-polished.mp3`, `menu-polished-bigger.mp3`). The Suno prompts below are the backup plan.

## Music: Suno (instrumental), round 3

- Round 1 was too chiptune, with drums that were too punchy.
- Round 2's boss track kept the tune and speed but came out muffled, like background noise. Words like "minimal", "soft" and "creeping" asked for that, so they're gone.

The target is still **the vibe of the game's built-in music**: synths, a bass line that carries the tune, hardly any drums, and a melody that comes and goes. The boss should be **in your face**.

**How to make one:** upload the matching file from [`music-reference/`](music-reference/) to Suno, make a **Cover** of it, turn on **Instrumental**, and paste only the text below into **Styles**.

**On the free plan, leave the exclude list out.** Naming unwanted things in the Styles box can add them, and so can "no drums". These prompts only describe what we do want. If the separate Exclude styles field ever becomes available, put this there: `chiptune, drum kit, vocals`

**`music-boss.mp3`** (reference: `current-boss-music.mp3`)
> Loud, menacing dark synth instrumental, 168 BPM, E minor. A snarling, buzzing sawtooth bass line right up front, relentless fast notes climbing in half steps. Bright, gritty analog synths, dry and close. A sharp, nervous synth lead circles two close notes and cuts straight through. A low steady pulse locks to the bass. Urgent monster chase with a sly cartoon-villain grin, full energy from the first second

**`music-level.mp3`** (reference: `current-level-music.mp3`)
> Bouncy, moody analog synth instrumental, 138 BPM, A minor. A springy octave-jumping synth bass line leads the whole track, clear and up front. Crisp, dry synths with plenty of space between the notes. A light ticking pulse keeps time. A simple, spooky synth melody comes and goes. Hypnotic, playful, mischievous, steady energy from start to end

**Free plan limits** ([Suno's pricing page](https://suno.com/pricing), checked December 27, 2026): Cover and Extend are included, but Inspire, song downloads and commercial rights are not. Pro is $10 a month with 20 downloads. So: find prompts that work on the free plan, then make the final songs on a paid month.

**If it's still not right**, change one thing at a time. Still muffled: raise **Style Influence**. Drifts away from our tune: raise **Audio Influence**.

## Sound effects: ElevenLabs (Sound Effects)

**You don't need a paid plan to try it.** The free plan has 10,000 credits a month, and a sound costs 200 on automatic length (about 50 tries). Setting the length yourself is much cheaper: a 0.5 second sound showed 8 credits. To put free-plan sounds online you have to credit ElevenLabs in the title, and they can't be used commercially. Starter ($1 the first month, then $6) includes the commercial license. So: experiment for free, then make the final versions on a paid month. (From their [pricing](https://elevenlabs.io/pricing) and [publishing rules](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform), checked December 28, 2026.)

**Steps, one sound at a time:**

1. Sign in at [elevenlabs.io](https://elevenlabs.io) and open [Sound Effects](https://elevenlabs.io/app/sound-effects) (under Playground in the sidebar).
2. Paste the prompt from the table exactly as it is.
3. Check the three settings:
   - **Duration:** turn off Auto and set the length in the table. The shortest it allows is **0.5 seconds**, so use that for anything shorter and ask Claude to trim the file.
   - **Looping:** off.
   - **Prompt influence:** leave it at 30%. If the sound ignores the prompt, try about 60%.
4. Generate. You get four versions. Listen to all of them, and generate again if none fit.
5. Download the best one as **MP3** from the **History** tab.
6. Rename it to the name in the table plus `.mp3`, for example `sfx-laser.mp3`, and put it in `assets/audio/`.
7. Refresh the game. The file replaces the built-in sound. To go back, delete the file.

Start with `sfx-laser`, `sfx-zombie-die` and `sfx-player-die`: you hear those the most.

Keep durations short. Laser and hit sounds should be **under 0.3 seconds**.

| File | Prompt | Length |
|---|---|---|
| `sfx-laser` | A single retro arcade laser shot: one quick "pew" that drops from high to low, dry, no echo | 0.3s |
| `sfx-empty` | Dry mechanical click of an empty blaster | 0.2s |
| `sfx-zombie-die` | Cartoon slimy goo splat with a tiny zombie groan | 0.6s |
| `sfx-armor-hit` | Metallic clank of a laser bouncing off a steel helmet | 0.3s |
| `sfx-player-die` | Small spaceship explosion with crunchy debris | 1.2s |
| `sfx-powerup` | Bright rising arcade power-up chime | 0.6s |
| `sfx-hammer` | Huge cartoon hammer smash, heavy bonk with a squish | 0.6s |
| `sfx-boss-hit` | Short thick fleshy thud | 0.2s |
| `sfx-boss-laser` | Charged energy blast with a low thunder crack | 0.8s |
| `sfx-barf-stinger` | Three slow ominous deep bass drum hits, "bum… bum… bum" | 1.2s |
| `sfx-barf` | Gross cartoon monster vomiting a big gush of slime | 1.0s |
| `sfx-boss-die` | Giant monster death roar into a huge gooey explosion | 2.5s |
| `sfx-level-complete` | Triumphant short 8-bit victory fanfare | 2.0s |

## Free alternatives (no account limits)

- **[jsfxr](https://sfxr.me/):** free retro sound-effect maker in the browser. Click "Laser", "Explosion" or "Powerup" and export .wav. Great for arcade sounds.
- **[Pixabay](https://pixabay.com/sound-effects/) sound effects and music:** free to use, including in commercial games.
