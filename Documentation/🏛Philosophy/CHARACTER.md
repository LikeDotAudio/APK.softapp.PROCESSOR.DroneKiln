# Character: PROCESSOR.DroneKiln

A kiln: put a song in, take a drone out, and weigh both.

## What it cares about
- **Measure both ends the same way.** Source and drone use one analysis path.
- **Say what happened and what to do.** The page shows the problem under the source panel.
- **Privacy.** The header lists what the page must not do, first among them: upload audio.

## Its voice
The names are a potter's: kiln, fire, take. The page credits the method: "Paulstretch was devised by Nasca Octavian Paul."

## Scars
- The header records that the page was published to an artifact gallery on 2026-08-27 and "existed nowhere else" until it was pulled back into the tree (PLAN-204.01).
- The stretcher once ran on the main thread: "a spectrogram frame, a GC pause or a slider drag landed in the same queue as the next 4096 samples" (`js/kiln-page.js`, PLAN-3315.01).

## Odd choices
The worklet source is made with `toString()` from the page's own `FFT` and `Stretcher`, so there is one kiln and not two.
