# Contracts: PROCESSOR.DroneKiln

## Manifest (`display.json`)
id `DroneKiln`, name "Drone Kiln Paulstretch Generator", group Generators / Audio Signal & Drone Generator,
`kind` web, `class` execution, `autostart` false. No bus topic.

## Pure numeric core (`kiln-dsp.js`): `window.KilnDSP` and `module.exports`
| Member | Contract | Line |
|---|---|---|
| `FFT(n)`, `transform(re, im)` | In-place FFT | 19, 27 |
| `Stretcher(sampleRate, buffer)` | Paulstretch overlap-add; `setWindow(sec)` rounds to a power of two; `seek`, `grain`, `pull` | 45-119 |
| `keyOf(chroma)` | Krumhansl-Schmuckler key | 149 |
| `tempoOf(flux, frameRate)` | Tempo from the onset envelope | 174 |
| `pcOfHz(f)`, `PC`, `KS_MAJ`, `KS_MIN`, `DEMO_NOTES` | Pitch classes and the demo phrase | 143-204 |

## Table
`APKTable` id `dronekiln-assay`, one row per measure (`kiln-table.js:13-14`); reachable with `APKTable.get('dronekiln-assay')`.

## SDK `describe()` (`js/kiln-page.js:34`)
Input: audio file (decoded locally) or the demo phrase. Outputs: speakers, assay table, recorded take.
Controls: Stretch, Smear, Window, Play/Stop, Level, Waveform, Record take.
Problem codes: `file_unreadable`, `unsupported_browser`, `save_failed`, `script_error`.

## Audio safety
`DynamicsCompressor` at threshold -2 dB, ratio 20:1, before the destination (`js/kiln-page.js:219-221`).

## Tests
`npm test` (`node --test tests/*.test.mjs`): 10 tests over the numeric core and the table.

## AudioWorklet protocol (`js/kiln-page.js`)
| Contract | Value | Line |
|---|---|---|
| Processor name | `drone-kiln`, built from a Blob module; no inputs, one stereo output | 246-283, 314 |
| Page to worklet | `{cmd:'load', sr, len, channels:Float32Array[], stretch, smear, win, pos}` (buffers transferred) | 288-295 |
| Page to worklet | `{cmd:'stretch'\|'smear'\|'win'\|'seek', value}` | 262-267, 285-287 |
| Worklet to page | `{pos}` every 16 render blocks | 277 |
| Fallback | `ScriptProcessor`, 4096 frames, when no AudioWorklet or the module fails | 296-305, 320-328 |

## Controls, files and host
| Contract | Value | Kept at |
|---|---|---|
| Slider ranges | Stretch 2-128 and Window 0.03-2.0 s on a log scale; Smear 0-1; Level 0-1.5 | `js/kiln-page.js:66-69`, `index.html:91,97,103,113` |
| Keys and mouse | Space plays or stops; a click on the waveform moves the read head; a file may be dropped anywhere | `js/kiln-page.js:825-829,155-162,409-416` |
| Audio input | `decodeAudioData` of the file; `accept="audio/*"` | `js/kiln-page.js:390-391`, `index.html:61` |
| Downloads capability | `window.claude.use("downloads")` then `save({filename, data})`; error `code` `declined` or `too_large` | `js/kiln-page.js:457-469,496-503` |
| Recorded take | First supported of `audio/webm;codecs=opus`, `audio/webm`, `audio/mp4;codecs=mp4a.40.2`, `audio/mp4`; 128000 bit/s; `drone-{stretch}x.{webm\|mp4}`; stops at 15.4 MiB | `js/kiln-page.js:451-455,480,494` |
| Theme | Follows `prefers-color-scheme` and `data-theme="light"\|"dark"` on the root | `js/kiln-page.js:106-108`, `style.css` |
| Outside files | `/FrontEnd/shared/apk-palette.css` (optional) and a Google Fonts stylesheet | `index.html:33,37` |
| Table module | `kilnAssayTable(host, metrics)` returns `{table, set(k, sv, dv, srcPend, drPend, fate, fateCls), draw()}`; also `module.exports` | `kiln-table.js:8-41` |
| Metric keys | `peak`, `rms`, `crest`, `cent`, `flat`, `corr`, `tempo`, `key` | `js/kiln-page.js:530-539` |
| Fate words | `held`, `flattened`, `brighter`, `darker`, `noisier`, `widened`, `dissolved`, `drifted` | `js/kiln-page.js:717-733` |

## Audit coverage
Read in full: `README.md`, `display.json`, `package.json`, `index.html`, `style.css` (whitespace squeezed), `kiln-dsp.js`, `kiln-table.js`, `js/kiln-page.js`, `tests/dsp.test.mjs`, `tests/table.test.mjs`, `tests/apk-table-shim.cjs`.
Not read: `vendor/` (copies of shared libraries), `Documentation/` other than this file.
