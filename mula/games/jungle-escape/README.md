# Jungle Escape

An original 3D jungle runner by Mula Pride Technologies, served at `/mula/games/jungle-escape/`.

- `index.html` holds the whole game (three.js r128 scene, controls, sound, levels, power-ups). All shapes and textures are made in code; there are no image or sound files.
- `three.min.js` is three.js r128 (MIT licence, header kept), kept here so the game works offline.
- `manifest.json`, `sw.js` and `icons/` make it installable and playable without internet. Change `VERSION` in `sw.js` with every update so installed copies pick up the new files.
- The icons are PNG files and this repository ignores `*.png`, so add new or changed icons with `git add -f`.
- Best score, sound and button choices are saved in this browser under keys that start with `jungle.`.
