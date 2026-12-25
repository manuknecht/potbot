# PotBot

Helps to design pottery with a desired volume. The dimensions are inside dimensions of
the wet clay, the volumes apply to the fired pot. The requirements are in `Task.md`.

## Use
`dist` is not part of the repository. Run `build.ps1` once to create it (see below).

Start `dist\PotBot.exe`. It opens PotBot in its own Edge window. `dist\PotBot.html` is
the same tool as a single page for any modern browser. Both work offline.

The shrinkage (default 11.5 %) is in the settings menu (gear symbol, top right).
It is reset to the default at every start.

## Calculation
- **Shrinkage:** fired length = wet length x (1 - shrinkage), fired volume = wet volume x (1 - shrinkage)^3.
- **Gerade Tasse:** cylinder with a quarter circle between floor and wall.
- **Bauchige Tasse:** the wall is one circular arc through the bottom and top edges, with the
  maximum diameter as its widest point. The height of the widest point follows from this.
- **Krug:** truncated cone.
- **Fill line:** distance below the brim, a wet dimension like the others.
- **Desired volume:** scales the ticked dimensions by the same factor to reach the volume at the
  fill line. The other dimensions and the fill line distance stay unchanged. The scaled dimensions
  are rounded to 0.1 cm, so the volume can differ slightly from the desired one. If the volume
  cannot be reached, the possible range is shown.

## Files
| File | Content |
|---|---|
| `src\geometry.js` | Shapes, volumes, input checks, scaling |
| `src\drawing.js` | Side view |
| `src\texts.js` | German texts and number format |
| `src\app.js` | Connects inputs, calculation and drawing |
| `src\index.html`, `src\style.css` | Page and appearance |
| `launcher\PotBot.cs` | Source of `PotBot.exe` |
| `docs` | Built web app, created by `build.ps1`. Do not edit |
| `web` | Additions for the web app: icon, manifest, offline support |
| `tests\tests.js` | Automated tests |
| `tests\test-web.ps1` | Test of the web app |

## Build and test
Nothing needs to be installed on Windows with Edge.

    powershell -ExecutionPolicy Bypass -File build.ps1
    powershell -ExecutionPolicy Bypass -File run-tests.ps1

## Android
`docs` is PotBot as an installable web app: the same page plus icon, manifest and offline support.
GitHub Pages publishes this folder (Settings > Pages: branch `main`, folder `/docs`). Open the
address in Chrome on the phone and choose "Install app" or "Add to home screen" in the Chrome menu.

To update the app, run `build.ps1`, then commit and push the changes. The phone downloads
the new version in the background and shows it the next time the app is opened.

Alternatively, copy `dist\PotBot.html` to the phone and open it with Chrome.

The test of the web app (installable, works offline) needs Python. Run `build.ps1` first:

    powershell -ExecutionPolicy Bypass -File tests\test-web.ps1
