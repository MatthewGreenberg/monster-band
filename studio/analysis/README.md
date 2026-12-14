# Optional score analysis

The player and Blender bake use the included score in src/score.js. The files here are for redoing the estimates on Zoomba Lala. Work on a copy, as the last command replaces the score. The source recording is embedded in the offline page and the Blender file.

Run from this directory with FFmpeg, Python 3.11 and the dependencies below. The first Demucs run downloads the model weights. It processes the audio locally. The original run used Apple Silicon with MPS. On another platform use CPU in place of MPS.

```sh
python -m pip install numpy scipy soundfile torch==2.7.1 torchaudio==2.7.1 demucs
ffmpeg -i ../../public/zoomba.mp3 -vn -ar 44100 mix.wav
PYTORCH_ENABLE_MPS_FALLBACK=1 python -m demucs -n htdemucs --shifts 1 -d mps mix.wav
python analysis.py
python score.py
```

The activities are ordered vocals, keyboards, bass and drums. The keyboard track follows non-bass accompaniment including the short melodic stabs. Drum rows contain time in seconds, strike target index and strength. Bass rows contain time, string, fret and finger. Keyboard rows contain time, center key and a three-bit fingering mask.

Separation and onset detection are estimates. A new separation can yield slightly different results. The song-specific section times, vowels, responses and breaks are authored in score.py and src/song.js. Changing recordings also requires remapping those cues.
