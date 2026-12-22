# Interview room

A path-traced 3D set for the redesigned homepage: a one-colour room with a table, two facing
steel-tube chairs, a yellow foam microphone and 3D letters on the wall. Experimental. The app does
not import it.

- `set.js` builds the scene. `room()` takes colours, light strengths and the wall text.
- `set.html` loads the bundle. `drive.mjs` opens it in headless Chrome. `one.mjs job.json` renders
  the pictures listed in a job file: `{ w, h, load, shots: [{ cam, n, out }] }`.
- Install with `npm install --legacy-peer-deps`, then `npm run build`.
- The wall letters need `archivo.ttf`: Archivo from Google Fonts at width 125, weight 800.

## What was learned

- `three-gpu-pathtracer` 0.0.31 no longer exports `WebGLPathTracer`. Version 0.0.24 does.
- Direct3D 11 took minutes to compile the shader. Vulkan took about 5 seconds.
- Loading several scenes in one page crashed the tab. Use one browser per scene.
- `drive.mjs` has a Windows Chrome path and defaults to Vulkan. Change both on another machine.

Rendering is heavy. Do not run it on the project owner's PC.
