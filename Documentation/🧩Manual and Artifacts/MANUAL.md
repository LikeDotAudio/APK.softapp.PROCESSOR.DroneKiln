# Drone Kiln user manual

## Purpose
The Drone Kiln stretches a sound until it becomes a standing drone. It uses the Paulstretch method.
It measures the source and the drone in the same way. All work stays in your browser.

## Before you start
- You need a current browser.
- Use `localhost` or HTTPS for the best audio path.

WARNING: Set a low level before you press play. A stretched signal can be loud.

## Start
1. Open the **Drone Kiln** tile, or open `index.html`.
2. Select **Choose a file**, or drop a sound file on the page.
3. As an alternative, select **Use the demo phrase**.

## Make a drone
1. Set **Stretch** between 2 and 128 times.
2. Set **Window** between 0.03 and 2.0 seconds.
3. Set **Smear** between 0 and 1.
4. Select **Play**.
5. Click the waveform to move the read position.
6. Change **Level** if necessary.

## Read the assay
The **Assay** table compares the source and the drone. It shows peak, level, crest, brightness, flatness,
stereo, tempo and key. The pitch-class bars show the note content.

## The screen
![Drone Kiln playing the demo phrase](../📸Shots/kiln-playing.png)

| Area | Function |
|---|---|
| Source panel | Shows the file and its waveform. |
| Sliders | Set stretch, smear, window and level. |
| Spectrogram | Shows the drone spectrum. |
| Assay | Compares source and drone. |

## Troubleshooting
| Problem | Cause | Action |
|---|---|---|
| "Could not decode" message | The browser cannot read the format | Convert the file to WAV. |
| The drone breaks up | The browser uses the fallback audio path | Open the page from `localhost` or HTTPS. |
| No **Record take** button works | The browser does not offer downloads | Record the system audio with another tool. |

## Limits
- **Record take** works only in a host that offers downloads. A take stops at 15.4 MB.
- The window length is a power of two, from 256 to 65 536 samples.
- The source loops while the drone plays.
