# Jonah Butterbaugh's resume

- The page: https://gmrmk.github.io/jonah-butterbaugh/
- On paper: [Resume PDF](Jonah_Butterbaugh_Resume.pdf)

The page is a case for a recruiter to investigate, told in one ray-traced film of floating toys. The thumb, the wheel or the arrow keys move it, forwards and backwards. The key at the edge turns the sound on and off. A looking glass finds what the picture riddles name, and every find puts a clue into a case file.

Browsers that cannot play the film, and readers who ask for less motion, get still pictures. The whole resume reads without scripts. The film, the riddles, the sound and the case file need them.

## Look at it on your computer

```
python3 -m http.server
```

Open http://localhost:8000. There is nothing to install and nothing to build, and the page loads nothing from other servers.

## Check it

```
node check.mjs
```

It checks words, links, files and weights. It ends with "all rules hold", or with one line for every fault.

## What is where

- `index.html`: the words of the page
- `styles.css`, `flat.css`: the look, and a plain layout for small or enlarged windows
- `page.js`: scrolling, words, picture riddles
- `film.js`: the film player (WebCodecs and WebGL 2)
- `slides.js`: still pictures in the film's place, for computers that do not play it and for phones that ask for less motion or cannot play it
- `glass.js`: the looking glass
- `clues.js`: the clues and the case file, with a log of what the page did by itself
- `clip.js`: a paper clip that makes copies of itself, and a Stop that works
- `key.js`, `music.js`: the key that turns the sound on and off, and the sounds
- `toys.mp3`, `toys.json`: the voices of the toys. `hush.mp4`: a silent film that lets an iPhone play sound
- `film/`: the film in short pieces (H.264), and its still pictures. There are three sizes: one for phones, one for computers (1920 x 1080), and one for computers with a large or very sharp screen (2560 x 1440)
- `near/`, `things-*.json`: close-ups for the looking glass, and where each toy is

## Credits

- Letters: Besley, SIL Open Font License 1.1, see [fonts/OFL.txt](fonts/OFL.txt)
- Sounds: cut from recordings by [Kenney](https://kenney.nl) (CC0 1.0), or made with code
- Built with Claude Code
