# ADR-0017: A voice message is a WAV file made in the browser

- **Status:** proposed
- **Date:** 2026-12-26

## Context
Browsers record sound in different formats: WebM or Ogg with Opus, or MP4 with AAC. Not every browser plays what another has recorded, and a voice message must play everywhere (027-AC18). The server must take only sound and rebuild the file (R-061). It has little memory and no program that converts sound (ADR-0014). A message lasts up to 60 seconds and weighs up to 2 MB.

## Decision
- The browser records with `MediaRecorder` in its own format, opens the recording itself with `decodeAudioData`, and writes it as WAV: one channel, 16 000 samples a second, 16 bits. A minute weighs 1.9 MB.
- The server takes only this one form. It checks the header, the length and the weight, and writes a new header in front of the samples. Nothing else of the file is kept.

## Alternatives considered
- **Opus or AAC with `mediabunny`, as for a video** — about eight times lighter. But no one format can be made in every browser: Firefox cannot make AAC, and older Safari cannot make Opus.
- **Keep what the browser has recorded** — the least code on the site. But the server would have to check four formats, and some browsers could not play some messages.

## Consequences
- It plays in every browser, and the check on the server is about thirty lines without a package.
- Speech is clear, music sounds like on a telephone.
- A minute takes 1.9 MB of the free storage and a few seconds on a slow network. A lighter format can come later: the old files will still play.
