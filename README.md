# Dayglow • Zoomba Lala

A fuzzy four-piece monster band playing a full song in Three.js (WebGPU, WebGL 2 fallback) with live fur, IK, lasers, fog and camera cuts.

![Dayglow](docs/screenshot.png)

## Play

Open **Dayglow.html** in Chrome. It's fully self-contained and works offline. Press **Space** to play.

**Keys:** Space play/pause · H hide controls · W wide view · 0 music-video cuts · 1–4 solo a player. Click characters to bounce them and drag to brush their fur.

**URL options:** `?stats` · `?quality=low|full` · `?gl` · `?clean` · `?time=40.2` · `?shot=0` · `?intro=0`

## Develop

Node 20.19+.

```sh
npm ci
npm run dev        # dev server
npm test           # quality, camera, show, song and contact tests
npm run portable   # build dist/ and Dayglow.html
npm run bake       # resample performance, songs and camera for Blender
```

Blender scene: **Dayglow.blend**. To rebuild it, run `studio/build.py`. Audio-analysis details are in `studio/analysis/README.md`.
