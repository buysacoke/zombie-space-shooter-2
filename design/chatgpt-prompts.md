# ChatGPT Image Prompts — Round 1 (Prototype Art)

> **Not in use (2026-12-22).** We tried these and prefer the game's own retro arcade look, drawn in code (GDD §10). Kept for reference. The STYLE block below asks for glossy 3D renders, so rewrite it before using any of these prompts again.

## How to use these

1. **Start with Prompt 0 (the style frame).** Regenerate and tweak it until you love the look. It sets the style for everything else.
2. **For every prompt after that, attach your approved style frame** and keep the line "Match the art style of the attached image" in the prompt. That keeps everything consistent.
3. Ask for a **transparent background** on every game piece (all prompts except 0 and the background). If ChatGPT gives you a solid background anyway, reply: *"Same image, but with a fully transparent background, PNG."*
4. Save every attempt into `concept-art/`. Save the ones you approve into `assets/sprites/` with the **exact file name** listed. The game picks them up as soon as you refresh.
5. Things will look small in the game, because a zombie is about the size of a coin on screen. **Bold shapes and thick outlines beat fine detail.** Check: can you tell what it is when it's tiny?

---

## The style block (reused in every prompt)

> **STYLE:** Stylized 3D-rendered cartoon game art, like a modern arcade game. Chunky, bold, readable silhouettes with a thick dark outline. Glossy materials, soft studio lighting with a bright rim light. Saturated toxic-green, purple and neon-cyan colors against deep space. Fun and a little gross, not scary or gory. Kid-friendly.

---

## Prompt 0: Style frame (key art)

> Create a wide 16:10 action scene for a video game called **Zombie Space Shooter 2**. Viewed from above, a small sleek silver-and-blue spaceship at the bottom fires twin cyan laser bolts upward at a swarm of cartoon zombie heads floating in deep space. Some zombies wear bolted-on metal armor helmets. At the top, a giant angry zombie boss head with a huge jagged mouth is barfing out more little zombies in a spray of green goo. Glowing power-up orbs float nearby. Stars and a purple nebula in the background.
>
> STYLE: Stylized 3D-rendered cartoon game art, like a modern arcade game. Chunky, bold, readable silhouettes with a thick dark outline. Glossy materials, soft studio lighting with a bright rim light. Saturated toxic-green, purple and neon-cyan colors against deep space. Fun and a little gross, not scary or gory. Kid-friendly.

Save the approved one as `concept-art/style-frame.png`.

---

## Prompt 1: Player ship → `assets/sprites/ship.png`

> Match the art style of the attached image. A single game sprite of the player's spaceship, **viewed from directly above, nose pointing straight up**. Sleek silver-and-blue fighter with swept wings, a glowing cyan cockpit, red wingtip lights, and an orange engine glow at the back. Symmetrical left to right. Centered, filling most of the frame, on a **transparent background**. Square image. No text, no shadow on the ground.

## Prompt 2: Regular zombie → `assets/sprites/zombie.png`

> Match the art style of the attached image. A single game sprite of a **cartoon zombie head** floating in space, **facing the viewer**. Rotting green skin with darker patches, glowing red eyes, a crooked grin with a few big blocky teeth, a stitched scar on the forehead, one ear half-chewed. Goofy-creepy, not scary. Round, compact silhouette. Centered on a **transparent background**. Square image. No text.

## Prompt 3: Armored zombie → `assets/sprites/zombie-armored.png`

> Match the art style of the attached image **and the attached zombie**. The same cartoon zombie head, now wearing **bolted-on scrap-metal armor**: a dented steel helmet with rivets covering the top of the head, metal cheek plates, and a chin strap. The glowing red eyes and toothy grin are still visible. It should look clearly tougher than the regular zombie, but the same size. Centered on a **transparent background**. Square image. No text.

*(Attach both the style frame and your approved `zombie.png`.)*

## Prompt 4: Boss 1, The Original → `assets/sprites/boss.png`

> Match the art style of the attached image. A single game sprite of a **giant zombie boss head**, facing the viewer. This is the classic boss from the first game: a huge round green zombie head with thick angry eyebrows, big yellow eyes with red pupils, bulging purple veins, and an **enormous jagged mouth in the lower third of the head**, wide open with rows of sharp teeth and green drool dripping out. Round silhouette, very menacing but cartoony. Centered on a **transparent background**. Square image. No text.

**Important:** the mouth must be in the **lower part** of the head, because barfed zombies shoot out of that spot.

## Prompt 5: Player laser → `assets/sprites/laser.png`

> Match the art style of the attached image. A single **cyan energy laser bolt**, a thin glowing capsule pointing straight up, with a bright white core and soft cyan glow. Tall and narrow. Centered on a **transparent background**. No text.

## Prompt 6: Boss laser → `assets/sprites/boss-laser.png`

> Match the art style of the attached image. A single **orange-red fireball energy blast**, a round glowing orb with a white-hot core and crackling orange energy. Centered on a **transparent background**. Square image. No text.

## Prompt 7: Power-up icons (one image each)

> Match the art style of the attached image. A single **glowing round power-up orb** for a video game: a glossy sphere with a bright rim glow and a bold white symbol inside. [DETAILS]. Centered on a **transparent background**. Square image. No text.

Replace [DETAILS] with:
- `assets/sprites/powerup-speed.png`: *Blue glow, with a symbol of two stacked upward chevrons / a speed arrow.*
- `assets/sprites/powerup-multishot.png`: *Orange glow, with a symbol of three laser beams fanning out upward from one point.*
- `assets/sprites/powerup-hammer.png`: *Purple glow, with a symbol of a big chunky war hammer.*

## Prompt 8: Hammer → `assets/sprites/hammer.png`

> Match the art style of the attached image. A **big chunky cartoon war hammer**: a heavy steel head with glowing purple runes and a wooden handle, shown from the side with the **head at the top**, tilted slightly. It smashes zombies, so make it look powerful and fun. Centered on a **transparent background**. Square image. No text.

## Prompt 9: Background → `assets/sprites/background.png`

> Match the art style of the attached image. A **wide 16:10 deep-space background** for a top-down shooter game: very dark navy space, a soft purple-and-green nebula, a few distant stars, and maybe a small far-off planet in one corner. **Keep it dark and low-contrast** so the ship and zombies stand out on top of it. No spaceships, no characters, no text.

---

## Bonus concept art (for later; not needed in the game yet)

Save these in `concept-art/`. They're for exploring what's coming next.

- **Robot-suit zombie:** *"…a cartoon zombie riding inside a clunky homemade robot suit: a glass dome helmet with the zombie's head inside, mechanical arms, glowing vents…"*
- **Boss 2, Big Goo:** *"…a giant wobbly blob of translucent green goo with zombie faces, bones and eyeballs floating inside, a wide drooling mouth, silly and gross…"*
- **Boss 3, Zombie Mothership:** *"…a rusted alien flying saucer covered in patches of zombie flesh, with a glowing hatch on its belly, green lights, and zombie arms hanging out of the windows, seen from slightly below…"*
