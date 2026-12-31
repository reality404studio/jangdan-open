# Jangdan · 장단

[한국어](README.md) · [Recording credits](SAMPLES.md) · [Contributing](CONTRIBUTING.md)

Turn one melody into three arrangements for Korean instruments. Import a MIDI file or type Korean solfège. Compare the original line with arrangements that use different **tori** (melodic idioms) and **jangdan** (rhythmic cycles). Listen to the same score with two gayageum voices, or change the density while keeping the voice fixed.

## Run locally

Use Node.js 24.x from 24.15 onwards and npm. The browser interface is in Korean.

```sh
git clone https://github.com/reality404studio/jangdan-open.git
cd jangdan-open
npm ci
npm run serve
```

Open [the local studio](http://127.0.0.1:4173/) and select **가락 넣기** to enter a melody. Try **여백 있게** for a sparse arrangement or **촘촘하게** for a denser one. The **가야금 소리** selector changes the playback voice. Imported melodies are processed in the browser. Songs and imported samples stay in that browser's origin-specific storage.

A fresh checkout includes 240 sanjo gayageum takes and 20 janggu files. Missing recordings fall back to synthesized sounds. For 151 additional gayageum, geomungo, daegeum and haegeum recordings, run `npm run samples:ensemble` and restart the server. This optional command fetches about 78 MB from the public studio. To use an existing directory of the corresponding FLAC files offline, run `npm run samples:ensemble -- /path/to/kit`. Each file must match the [manifest](samples/ensemble.json).

## Use just one component

- [score](packages/score) defines rhythms, tori, instruments and the v1 JSON score. `parseSong` and `serializeSong` preserve extension fields.
- [arranger](packages/arranger) imports MIDI or solfège and returns score variants. Run `node examples/arrange.mjs melody.mid > version.json` to save the first score. The optional second argument selects a zero-based line. A text file containing Korean solfège also works.
- [instruments](packages/instruments) schedules notes and renders audio from a score. `npm run sanjo:panel` makes a self-contained `dist/Sanjo12.html`. `npm run sanjo:sfz` writes nine SFZ patches and 240 WAVs to `dist/Sanjo12-SFZ/`.
- [studio](apps/studio) connects the workspaces in a browser. `npm run build` and `npm run serve` recreate `dist/`. Generate the standalone panel and patches after building.

The arranger and instruments each depend only on the score workspace. The package names below are local workspace imports.

```js
import { readSol, arrange, STAR } from '@jangdan/arranger';
import { serializeSong } from '@jangdan/score';

const line = readSol(STAR);
const options = { air: 1, level: 1, seed: 17, sanjo12: true };
const [first, second, third] = arrange(line, options);
console.log(serializeSong(first.song));
```

MIDI import selects one monophonic line per track/channel candidate, usually favoring the top note in a chord. `moved` counts pitch adjustments and `cut` reports beats beyond the 32-cycle limit. A sparse arrangement may sustain earlier notes across later attacks. The original input remains intact. Rules in this project model selected musical practices and listening preferences. Passing the tests does not establish stylistic authenticity.

Run `npm test` for music logic, sample decoding, saved-song compatibility and simulated browser checks at two widths. Run `npm run test:core` to skip the browser checks.

## Licensing

Original software uses the [MIT license](LICENSE). Recordings and derived samples from the National Gugak Center, Korea, use [KOGL Type 1 with attribution](SAMPLES.md). Keep their credits with redistributed audio.
