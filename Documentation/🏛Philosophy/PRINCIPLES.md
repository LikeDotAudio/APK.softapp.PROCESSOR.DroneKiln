# Principles — PROCESSOR.DroneKiln

The rules the kiln keeps, each with the code that keeps it (all in `index.html`). Ecosystem rules are cited, not copied: [Soft Apps](../../../../../../../Documentation/%F0%9F%8F%9BPhilosophy/Soft%20Apps/readme.Soft%20Apps.md).

← [Wiki home](../README.md)

| Principle | Kept by | Where it breaks |
|---|---|---|
| **Measure both ends the same way.** Source and drone pass through one analysis path (2048-point Hann FFT), so the two assay columns differ only by the kiln. | header comment (lines 5–8); `startAssay` (line 1255), `meter` (line 1358) | — |
| **One kiln, not two.** The AudioWorklet module is generated from the page's own `FFT` and `Stretcher` with `toString()`, not a second copy. | `kilnModule` (line 877) over `FFT` (line 552) and `Stretcher` (line 578) | — |
| **Keep going on an error.** No AudioWorklet → a ScriptProcessor rather than silence; an undecodable file gets a plain message and the previous sound stays; a failed save says why. | `start` (line 937) / `makeScriptNode` (line 927); `loadFile` (line 1016); `toggleRec` (line 1101) | — |
| **The audio never leaves the page.** Every transform is local; no upload path exists. | header `MUST NOT` (line 10); the only network reference is the Google Fonts stylesheet (line 32) | The font request still reaches Google on every open. |
| **Protect the ears.** Output goes through a brick-wall limiter. | `createDynamicsCompressor` (line 850) | — |
| **No machinery.** One file, no build, no framework, no dependency. | `index.html` | — |
| **Say only what is true about the bus.** | `display.json` declares no `dataChannels` | The page has no MQTT client and publishes nothing, so the manifest promises no bus channel (its `arraysIn`/`dataOut`/`dataChannels` were dropped, LOOSE-processor-arrays-in-data-out-displayjson-and-utilityrenames). |
