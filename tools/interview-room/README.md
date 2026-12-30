# Interview room

A 3D set for the redesigned pages: a blue room with a table, two facing steel-tube chairs, a yellow
foam microphone and 3D letters on the wall. Blue is always the room. Yellow is always the
candidate's voice. Experimental. The app does not import it.

## Render the stills

`room.py` builds the whole scene in code and renders it with Blender's Cycles engine on the CPU, so
no graphics card or Blender install is needed. It needs the Python version that the `bpy` package
supports (3.13 for `bpy` 5.3).

```sh
python3 -m venv venv && venv/bin/pip install bpy==5.3.1 pillow fonttools
venv/bin/fonttools varLib.instancer Archivo.ttf wdth=112 wght=800 -o archivo.ttf
venv/bin/python room.py archivo.ttf out wide,seat --scale .4 --samples 24   # quick check
venv/bin/python room.py archivo.ttf out wide,seat,mic,results,phone         # full quality
```

`Archivo.ttf` is the variable font from Google Fonts. The camera positions are in `SHOTS`:

| Shot | Used for |
| --- | --- |
| `wide` | Homepage, before "Preview 3 questions" |
| `seat` | The candidate's view, where the first question starts |
| `mic` | Close-up for recording |
| `results` | One column per skill, in proportion to the sample scores. The upper block is what a retry added |
| `first` | The same view with only the first attempt, for the toggle |
| `phone`, `phoneseat` | Tall versions of `wide` and `seat` |

## What was learned

- Blender's default AgX colour transform turned the yellow tan. Khronos PBR Neutral keeps it.
- Glass renders black when any surface normal points inwards.
- The window light is a real sun behind a mask with two bars. It does most of the work of making the
  room look like a place.

Rendering is heavy. Do not run it on the project owner's PC.

## Earlier browser version

`set.js`, `set.html`, `drive.mjs` and `one.mjs` are the first attempt, a path tracer running in
Chrome. `room.py` replaces it. `three-gpu-pathtracer` 0.0.31 no longer exports `WebGLPathTracer`
(0.0.24 does), Direct3D 11 took minutes to compile the shader, and `drive.mjs` has a Windows path.
