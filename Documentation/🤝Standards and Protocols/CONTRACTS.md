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
