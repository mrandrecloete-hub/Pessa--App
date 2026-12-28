# Jungle Escape

An original 3D jungle runner by Mula Pride Technologies, served at `/mula/games/jungle-escape/`.

- `index.html` holds the whole game: three.js r128 scene, controls, sound and music (made in code), five worlds that change every 600 m, weather, the giant ape chase, 11 kinds of obstacles, six power-ups, missions, badges, the coin shop and settings. All 3D shapes and textures are made in code, so the game never waits on model files.
- `splash.jpg` is Björn's own Jungle Escape poster, shown on the opening screen.
- `three.min.js` is three.js r128 (MIT licence, header kept), kept here so the game works offline.
- `manifest.json`, `sw.js` and `icons/` make it installable and playable without internet. Change `VERSION` in `sw.js` with every update so installed copies pick up the new files.
- The icons are PNG files and this repository ignores `*.png`, so add new or changed icons with `git add -f`.
- Progress is saved in this browser under the key `jungle.save` (version 3): best score, wallet coins, shop items, missions, badges, stats and settings. Older saves (`jungle.best`, `jungle.sound`, `jungle.pad`) are read once and carried over.
- Shop coins are earned in the game only. There is no real money anywhere in the game.
