# ADR-0017: A voice message stays in the format in which it was recorded

- **Status:** accepted
- **Date:** 2026-12-26

## Context
A voice message lasts up to 5 minutes (027). Browsers record sound as Opus in WebM or Ogg, or as AAC in MP4. It must play in the latest version of every big browser (027-AC18). The server must take only sound and rebuild the file (R-061), and it has little memory and no program that converts sound (ADR-0014).

## Decision
- The browser records with `MediaRecorder`, Opus in WebM where it can, otherwise what it has, at 32 kbit a second. A trial in Chromium: 5 seconds weigh 19 KB, so 5 minutes weigh about 1.1 MB. Nothing is converted.
- The server opens the file with `mediabunny`, which it already uses for videos. It takes one track of sound, Opus or AAC, and nothing else, and copies its packets into a new file: Opus into WebM, AAC into MP4. Titles, places and other tracks stay behind. The length is counted from the packets, because a recording has none in its header.
- The bars of the sound are 40 numbers. The browser of the author counts them from the recording and sends them with the message, the server only checks that they are 40 numbers from 0 to 100.

## Alternatives considered
- **WAV made in the browser** — one format for all and a simple check. But 5 minutes weigh 9.6 MB: slow to send, and a hundred of them fill a gigabyte.
- **One light format made in every browser** — no such one exists: Firefox cannot make AAC, and older Safari cannot make Opus.
- **The server counts the bars** — nobody could send false ones. But it cannot decode sound, and false bars harm nobody.

## Consequences
- Sending is quick, listening starts at once, and the rebuilt file can be moved through from any place.
- An old browser may not play a message from another one: it shows «Couldn't load the voice message».
- A file that was cut off is not always noticed: it is only shorter.
