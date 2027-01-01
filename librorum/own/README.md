# Stories of our own

Each folder is one story: `story.txt` is its script, in the same commands as FGO's own scripts, and the rest is what it brings
along. `src/own.js` lists the files, the words on the story's page, and the moments a story draws itself. The build stops when a
file is missing there, or listed but not here.

## zero-percent

Van Gogh the Pretender is Noyr's own servant. `sprite.webp` has the size and faces of FGO's figures: 1024x768 for the body, then
faces of 256x256 (1 neutral, 2 happy, 3 sad, 4 shocked, 5 seen the water). The sounds are made in code (`tools/own_sounds.py`) and hold
nothing of the game's. What loops is a wav, because an mp3 has a little silence at both ends.

## august

The interlude after Zero Percent, in sections, each with a place on a map and three parts, the arrows (`1-1.txt`, `1-2.txt`...). `parts` and `waters` in `src/own.js`
say where the places are and which `map-N.webp` shows after N of them; progress is kept per section. `sprite.webp` is the
Pretender in her fry stand outfit (1 happy, 2 sad, 3 shocked, 4 seen the water), and
`sprite-black.webp` is the other Pretender (1 neutral, 2 happy, 3 sad, 4 crying, 5 looking left, 6 stressed). The map and the places with water in them are painted
in code. The village isn't a real one, and nobody in it has the name of somebody who was in the flood of 1953.
The volumes in its scripts are measured: each sound effect is asked for as loud as it needs to be, because half of FGO's are recorded
so softly that you can't hear them under the music. The creak, the lick, the key, the pen and the heartbeat are made in code (`tools/own_sounds_august.py`),
and so is the sound under her True Name (`tools/own_sounds_name.py`). That moment, the register you write in and the last card are drawn by
`src/own2.js`, from the `true-*.webp` pictures and, for the first card, the game's own Foreigner on Atlas Academy.
