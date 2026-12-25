# Principles — PROCESSOR.DroneKiln

The rules the kiln keeps, each with the code that keeps it (page code in `js/kiln-page.js` and `index.html`). Ecosystem rules are cited, not copied: [Soft Apps](../../../../../../../Documentation/%F0%9F%8F%9BPhilosophy/Soft%20Apps/readme.Soft%20Apps.md).

← [Wiki home](../README.md)

| Principle | Kept by | Where it breaks |
|---|---|---|
| **Measure both ends the same way.** Source and drone pass through one analysis path (2048-point Hann FFT), so the two assay columns differ only by the kiln. | header comment of `index.html`; `startAssay` (`js/kiln-page.js` line 563), `meter` (line 666) | — |
| **One kiln, not two.** The AudioWorklet module is generated from the page's own `FFT` and `Stretcher` with `toString()`, not a second copy; the same `kiln-dsp.js` is what the tests load. | `kilnModule` (`js/kiln-page.js` line 246) over `FFT` and `Stretcher` (`kiln-dsp.js`) | — |
| **Keep going on an error.** No AudioWorklet → a ScriptProcessor rather than silence; an undecodable file gets a plain message and the previous sound stays; a failed save says why. | `start` (`js/kiln-page.js` line 306) / `makeScriptNode` (line 296); `loadFile` (line 386); `toggleRec` (line 471) | — |
| **The audio never leaves the page.** Every transform is local; no upload path exists. | header `MUST NOT` (line 10); the only network reference is the Google Fonts stylesheet (line 32) | The font request still reaches Google on every open. |
| **Protect the ears.** Output goes through a brick-wall limiter. | `createDynamicsCompressor` (`js/kiln-page.js` line 219) | — |
| **No machinery.** A page, a style sheet, two scripts and a numeric core (classic scripts, so it opens from disk), no build, no framework, no dependency. | `index.html`, `js/kiln-page.js`, `kiln-dsp.js` | The suite palette is linked from `/FrontEnd/shared/` and only applies inside APK:OS. |
| **Say only what is true about the bus.** | `display.json` declares no `dataChannels` | The page has no MQTT client and publishes nothing, so the manifest promises no bus channel (its `arraysIn`/`dataOut`/`dataChannels` were dropped, LOOSE-processor-arrays-in-data-out-displayjson-and-utilityrenames). |
