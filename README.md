# Dayglow • Zoomba Lala

Open **Dayglow.html** in Chrome for the complete scene. It embeds the model, renderer, cue data and original stereo MP3 so it works offline. Press Play or Space. Volume starts at 50% on every load. Use the slider next to the speaker, or press the speaker to mute and restore the previous level. This only changes the player volume. Drag the position slider to jump to a passage. The song ends at 2:48.52. Play again to restart. The scene runs in Three.js WebGPURenderer with a WebGL 2 fallback. The Session panel identifies the active backend.

## Performance and testing

Playback targets 60 frames per second. Phones, small screens, low-memory devices and machines with four or fewer reported CPU threads start with a compact profile. It uses about 135,000 strands, a 1024-pixel shadow map, simplified prop meshes and a smaller bloom buffer. It uses the stage contact shadows without the extra screen-space occlusion pass. Both profiles keep the interactive fur, IK, song cues, moving laser illumination and camera cuts. The browser can step down resolution and visible strand count during sustained slow frames, then raise them after sustained recovery. The audio clock drives the choreography at every level.

Append `?stats` to measure playback on the actual device. The readout updates every two seconds and shows the rate of submitted frames, drawing buffer dimensions, profile and level, and the number of frame intervals over 22 ms. Level 0 is the highest setting for that profile. Frame submission rate is an estimate of smoothness, not a direct measurement of display presentation. To compare devices, try the full-band shot with `?stats&shot=0`, then the automatic cuts around 1:44. Test in portrait and landscape after the device has warmed up.

Use `?quality=low` to start with the compact profile on any screen. Use `?quality=full` for fixed desktop quality or `?clean` for repeatable captures without controls. An explicit `density` parameter locks the chosen strand count. `?gl&stats` tests the WebGL 2 fallback. Run `npm test` to check the frame budget, rotation, recovery and capture settings alongside the existing animation tests.

The browser combines rigid instrument parts by finish and attaches each group to its moving parent. The fingers, key hinges and meter bars drive shared skinned meshes. Individual keys keep their touch targets. The floor, instruments and fibers share one sun shadow map. The compact version uses meshoptimizer by Arseny Kapoulkine under the MIT license included in the standalone HTML.

### Measured playback

In headless Chrome on an Apple M4 Max, a 390 × 844 touch viewport at 3× device scale and 4× CPU throttling averaged 60.0 submitted frames per second across all 168.52 seconds. The test used WebGPU, muted audio playback and six taps across 50 shots. The 95th and 99th percentile frame intervals were 17.6 and 18.1 ms. Five intervals exceeded 22 ms, with a maximum of 26.5 ms. The compact profile stayed at level 0. The wide shot used 300 draw calls, down from 3,160 in the same viewport. Separate short samples at idle, during the first chorus and around 1:44 averaged 60 fps with WebGL 2. These measurements use a desktop GPU. Test a physical device with `?stats` to check its graphics throughput and sustained thermal performance.

## Before playback and on pause

The opening title shows loading progress through renderer initialization, model loading, fur generation, audio preparation and the first two frames. The title fades to a full stage with everyone in place. The camera moves forward and lowers into the wide view over 2.45 seconds. This silent move runs once on page load. It respects reduced-motion preferences. Use `?intro=0` to skip the camera move. `Opening.mp4` previews the sequence with a sample load time. The interactive opening in `src/entrance.js` leaves the music video and Blender timeline at their original start times.

The whole group waits for Play. The four players shift their weight at individual rates, blink, and hold the instruments. Pausing freezes the audio time, eases the lens back to the wide shot and settles the hands. The same waiting loop continues after the last note. Press Play to resume at the stored song time and camera choice. The pose, fur, lighting and camera blend in from the last waiting frame as the audio starts. The fog keeps drifting through the transition. To inspect one player while waiting, select a solo explicitly. URLs with `?time=` or `?beat=` initially show the requested performance frame for inspection.

Click or tap any character to give them a brief squash and stretch while waiting or playing. Each musician has a different timing and settles back into the current pose. The free ends of the fur trail the bounce and settle at different rates. The keyboardist’s horns wobble independently, and the bassist’s soft crown follows the tighter cuff. Tapping again before they settle preserves their momentum. Reactions.mp4 is a short demonstration using timed taps in the browser. Dragging the pointer brushes the fur without triggering the bounce. The interactive reactions live in `src/taps.js` and run before the arm and eye constraints. Movies and Blender playback follow the scored performance.

## Stage show

The stage lights fade from peach into plum over each build. The first two choruses peak around 0:40 and 1:29. The light lifts during the bass solo and reaches its darkest cue at the final chorus. The lasers retain their own intensity and the faces keep a soft fill. When the stage dims, the three spheres glow pink, apricot and lilac and cast pools of light onto the fog and floor. They fade back to matte pastels as daylight returns. Pausing returns the stage to daylight, and resuming recalls the current cue. Under **Session → Lights**, use **Dimming** to scale the fades from 0 (daylight throughout) to 1 (full song cues). The `fades` table in `src/show.js` sets the timing. `src/house.js` controls the light levels and fill colors.

Under **Session → Lights**, adjust **Fog** and **Lasers** independently. Set either to zero to turn it off. Two machines behind the drummer bring in pairs of cyan and pink beams. The bass solo uses two slow beams and a thin mist. The big chorus hits use all twelve beams and thicker fog. The upper beams cross behind the kit, the middle beams sweep over the musicians, and the lowest pair on each side skims the floor. The fans spread wider on high-energy phrases. Two layers of drifting fog span the floor with 62 smaller plumes (32 on the compact profile) moving from the machines past the performers and microphone. The cue table in `src/show.js` sets the fog density, number of beam pairs and sweep speed from song time and the four recorded instrument and vocal envelopes. Changing the playback speed, rewinding or jumping to a section preserves the lighting cues. The same beam paths drive the visible shafts and the light on the band. `src/concert.js` shortens a beam when it intersects a moving coat or the beanie, using fitted ellipsoids with soft edges. `src/laser-light.js` calculates distance to each active beam at the surface of the animated strands and fog layers. Fur tips, glints and silhouette hairs pick up the most light. The color also reflects faintly off the floor and chrome. Lowering Lasers fades the shafts and their reflected light together. Fog controls the density of the drifting layers independently. Press W for a continuous wide view. The short video Playing.mp4 shows the build, solo and final chorus from 1:54 to 2:24. The browser also supplies the waiting poses and live transitions. The video plays the song straight through.

## Rehearsal

The **Music video** camera follows the recording through 50 shots. The verses use long takes, and the beatbox and last chorus have a few quick half-bar exchanges. The five-second bass solo plays in a single pullback. Move the pointer across the scene for gentle pan and yaw, or up and down for pitch. Leave the scene to ease back to the planned shot. Touch and drag on a touchscreen. Brush the coats, nudge the beanie or horns, sweep the white keys for a warm glow or tap the cymbals for a wobble. These gestures work during playback and while paused. They leave the soundtrack unchanged.

Move the pointer or tap to reveal **Session**. The panel opens above the button. Select Playback, Lights or Stage. The portrait buttons isolate individual musicians, and Music video restores the automatic camera cuts. Use the shortcuts guide at the bottom of the panel for keyboard and touch gestures. Close the panel with the same button, the ×, Escape or a tap on the scene. Press Space for play or pause, H to hide or show controls, 0 to follow the edit, W for a continuous band view and 1–4 to isolate the singer, keys, bass or drummer. Bloom starts at 0.8, glitter at 2.8 and grain at 0.2. Adjust them in Session. The player waits for a click or keypress to start.

In **Session → Playback**, change **Speed** to retime the recording and motion together or **Energy** to adjust the size of the movements. **Fur motion** scales how far the tips lag behind. The default is 1. Slide down to 0 to isolate body motion or up to 1.65 for a looser coat. Press 1 to see the singer’s longer locks and 0 to return to the band.

The **Stage** tab moves the musician and instrument together. Wrist offsets are in local instrument coordinates. If a wrist moves out of reach, the arm stops at its maximum extension. Use Save pose and Load pose for stage positions, yaw and wrist offsets. These files omit the camera, effects and transport.

For reference framing use a square window. For a clean, repeatable frame append `?clean&time=40.2` to the URL. `?density=0.45` fixes the strand count at 45% of full density. `?shot=3&time=125` opens on the bass solo. Use `?rehearse` for the earlier silent 108 BPM practice loop with a separate Tempo control. Use `?shot=0` to keep the wide shot.

## Editing the shots

`src/director.js` defines each shot by its start time in seconds, subject, and opening and closing camera marks. Each mark stores magnification, yaw in degrees, elevation in degrees, then optional horizontal and vertical framing offsets. The subject codes are W for the band, L and R for pairs, V and F for singer and face, K and P for keyboardist and keys, D and T for drummer and kit, and B and G for bassist and fretboard. The next shot's start time ends the current move. Each shot eases up to a steady speed, then slows to rest. Magnification changes at a proportional rate. The live edit uses the audio time and fixed-rate exports use the frame nearest each attack. Adjust these times or marks and run `npm run portable` to update the player. Run `node studio/camera.mjs` to regenerate the Blender camera samples. The Blender build imports those samples through `studio/camera.py`. The last sample before each cut uses constant interpolation.

`src/touch.js` applies pointer movement after sampling the song. The `src/groom.js` shader bends tips near the pointer in the camera plane. The hat, horns, keyboard and cymbals use ray intersections and damped springs. These controls are active only in the interactive scene.

## Animation and rigs

The export contains eight skinned two-bone chains. Each target belongs to its instrument or drum setup. The Three.js solver uses the rest elbow as a pole and runs after body sway, singing, blinks, key presses, fretting, picking, stick arcs and cymbal rebound. See `src/performance.js` for the body, facial animation and wrist solver. The singer wraps the microphone and the drummer holds the sticks in curved grips. Keys and bass have independent two-segment fingers. Edit `src/playing.js` to change the chord patterns, frets, plucking sequence and drum contacts. Fingertips follow the moving surfaces at the default wrist offsets. Manual offsets can break contact. The animation is stylized and has no general collision solver, leg IK or live audio input.

The cymbal stands use a satin finish. Their tubing follows the stage dimmer with no view-dependent highlights or direct laser reflections. The drum kit uses rolled chrome rims and thin bronze cymbals with raised bells, felt seats and steel washers. In `src/drums.js`, reflected light follows the camera, stage lights and cymbal tilt. Highlights spread across the lathe grooves, and fine rings fade with distance. `studio/kit.py` gives Blender its own brushed bronze finish and clear coat on the drums. The web renderer handles the moving laser reflections. `Drums.mp4` is a continuous close-up of the passage starting at 1:39.26.

The piano has a tapered rose-metal case and a smoked-glass control strip. The 18 pieces of the X-stand retain their original geometry. The Blender model and key hinges are defined in `studio/build.py`. In the web player, `src/piano.js` adds moving reflections and laser spill. The nine meter segments face the keyboardist. They start along the edge nearest the keys and rise toward the audience, following the left and right keyboard parts in `src/playing.js`. The same meter motion is baked into Blender. `Keyboard.png` shows the meter during a note at 1:49.67.

The picking arm wraps around the body of the bass and the other thumb sits behind the neck. Run `node studio/test-bass.mjs 60` to sample the hands, thumbs, fingers and deformed sleeves against the body and neck at three energy settings. `node studio/test-song.mjs` checks instrument contacts at the scored note times. These tests assume the default wrist offsets and exclude loose hair tips.

The browser exposes `window.stage`. `stage.transport.audio` supplies playback time. Use `stage.transport.seek(seconds)` to jump to a passage and `stage.transport.toggle()` to play or pause. For offline capture, first call `await stage.renderer.setAnimationLoop(null)` and render each frame with `await new Promise(requestAnimationFrame); stage.renderAt(seconds, 0, 30)` for a 30 fps export. To direct a wrist from code set, for example, `stage.rig.arms.VoxR.offset.set(0, 6, 0)`. The beat controls the motion, sparkle and breeze.

The body gestures share an underlying eight-beat phrase at approximately 96.8 BPM. `src/song.js` layers each performer’s activity, hit accents, vocal responses, build, breaks and final pop over that pulse. `src/score.js` contains the actual event times in seconds, 50 Hz vocal curves and 20 Hz activity envelopes. Local stem separation and spectral analysis provided the timing and pitch estimates. The frets and fingerings are playable approximations. The singer’s aperture and width follow vocal energy and tone, with hand-shaped vowels on the hooks. `src/lips.js` smooths the mouth poses using centered windows and cubic interpolation. It smooths width more than jaw movement, so the lips can hold vowels while the jaw follows quicker syllables. Backing roles are arranged by section. `src/groove.js` gives each player a separate movement pattern. The singer sways over four beats, the keyboardist dips on offbeats, the bassist rocks in half-time and the drummer twists toward the cymbals and tom. The beanie’s ribbed cuff stays at the forehead while its crown flexes on the delayed nods.

The orthographic camera supplies the viewing direction to `performanceRig(get, camera)`. Each eye pivot points back along that direction in face space. The gaze follows the moving camera even when paused. The blinks are staggered. `blinkAmount` in `src/performance.js` sets timing for a faster close, a short hold and a slower release. Each pair of black shells rotates around the eye under its camera constraint. The iris and eyeball keep their size. Use `?shot=1&beat=7.16` for a partly closed singer and `?shot=1&beat=7.23` for the full blink. If you omit the camera, the rig uses the cover view for baking.

`src/coat-motion.js` samples the full song’s torso motion at 90 Hz. Four tracked points on each body drive ten damped spring responses. `src/follow.js` adds the softer version of the tap response to the performance. The fur tips lag behind changes of direction, the crown and cuff of the beanie flex separately, and each horn follows its side of the keyboardist’s head. The wrists track the bass as it dips under the bassist’s forward nods. `studio/test-clearance.mjs` measures the gap between the mouth and upper curve of the instrument throughout the song, including compressed and stretched poses. The silent rehearsal mode uses a periodic simulation at 72 points per beat with two warm-up cycles. Scrubbing the recording reproduces the same motion every time. The shader in `src/groom.js` pins roots to the skin and uses the different response times to bend the middle and tips of the locks. The springs follow the authored performance. Arbitrary dragging and hair collisions are outside this simulation.

The web groom uses mesh surface samples, shared spatial guides for clumping, variable pile, a face clearance mask, directional color, weighted arm fibers and a procedural breeze. Base strand colors include the directional sunlight for the cover angle. Laser lighting updates in world space as each player moves, including when you brush the fur. Changing the sun direction requires updating the base dye shading. See `src/groom.js` and `src/light.js` for look development. The browser adds shadow mapping, ambient occlusion, reflective tips, sparkle, diffusion, bloom, vignette and grain.

## Blender

The active scene in **Dayglow.blend** is **Dayglow • Take 01**. Play frames 1–5056 at 30 fps. The original MP3 is packed into a sound strip starting at frame 1. Its volume is 0.5. The MP4s use the same gain. Playback uses audio sync. The 15 timeline markers include Beatbox, Call & response, Bass solo and Coda. Enable overlays to inspect the rigs and move the sphere controls ending in Target in DG 07. Edit the existing animation keys for persistent wrist changes. In DG 07, **Camera gaze** follows the **Sleeve** camera. The eight **Look into lens** constraints hold the gaze as the orthographic camera rotates. DG 08 holds the lighter mesh groom, including **KnitCuff Tuft** and **KnitCrown Tuft**. The animated `LidUpper` and `LidLower` objects control the blink. Inspect frames 137 for the singer, 46 for keys, 90 for bass and 28 for drums. Blender uses 130 sampled transform tracks from the same performance as the browser. Select **VoxCoat Tuft** and open Object Data Properties → Shape Keys to edit six animated follow-through shapes. The other three coats use four shapes each. `studio/flex.py` approximates the browser motion with these keys for the default tempo. Rebake after changing the choreography. The browser adds string displacement, live strand lighting, animated sparkle and post-processing. Its shading is the visual reference.

The Blender preview follows the browser's dimming cues with keyframes on the Honey sun, floor material and mist emission. Each sphere has its own animated emission and a matching soft point light. DG 09 holds the rear machines and animated floor effects. Four soft point lights along each sampled beam approximate the continuous browser lighting for Blender renders. The lights and shafts follow the baked performance. If you reposition a character in Blender, these paths will need to be adjusted to match. The beam, glow and fog planes are hidden in the modeling viewport so the opaque cards do not obscure the band. They remain enabled for rendering. The sampled stage preview uses `studio/stage.json.gz` and `studio/stage.py`. To refresh that file after changing the stage, run the dev server, open the player, then execute the following in the browser console and replace the copy in `studio/`. Reload the player afterward.

```js
await stage.renderer.setAnimationLoop(null)
const data=await (await import('/studio/stage-bake.js')).exportStage()
const json=new Blob([JSON.stringify(data)])
const packed=await new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).blob()
const link=document.createElement('a')
link.href=URL.createObjectURL(packed)
link.download='stage.json.gz'
link.click()
```

The checked-in `public/band.glb` is the rest asset. The web player relies on stable names and custom properties including pile and reach. For manual geometry changes export only the active scene with the DG 08 groom and DG 09 stage excluded, transforms at rest, skinning, custom properties, Y up and modifiers applied. Do not bake the performance into the rest file. If a joint's rest position changes, update the rig's reach property too. The nine values are Blender-local XYZ for shoulder, elbow and wrist.

## Development

Use Node 20.19 or later from this directory.

```sh
npm ci
npm test
npm run dev
npm run portable
```

The portable build creates `dist/` and writes the self-contained `Dayglow.html` in the project root. To regenerate the models and the motion from the procedural source, first export the rest model, run the contact tests and sample the web animation into `studio/take.json` and `studio/springs.json` for the rehearsal and `studio/performance.bin.gz` for Zoomba Lala. The latter includes exact subframe strike times. Then run the full Blender build to keyframe the new performance. These files and the corresponding `studio/camera.json` are included, so Blender can also use them without Node. It rewrites `public/band.glb` and the sibling Dayglow.blend. Save any manual changes separately first.

```sh
DAYGLOW_MESH_ONLY=1 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python studio/build.py
npm run bake
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python studio/build.py
npm run portable
```

The source includes the original MP3. `npm run bake` consumes the supplied score and requires no audio models. For the optional analysis pipeline, see `studio/analysis/README.md`. All models are generated locally. The reference image is not used as a background or included in the package.
