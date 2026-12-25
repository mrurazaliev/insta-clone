# ADR-0014: The author's browser prepares a video, the server checks and rebuilds it

- **Status:** accepted
- **Date:** 2026-12-25

## Context
A Story can be a video of up to 60 seconds. Phones make files of hundreds of megabytes in many formats. The free server has little memory and a small share of a processor, and one request through the site carries at most 11 MB (ADR-0012, which left videos open). CR-006 lets the browser recode the video, but the server must not believe it.

We tried `mediabunny` 1.66.8 on this computer on 2026-12-25, with a turned video of 60 seconds, 1080 × 1920 px, with sound:
- Chrome 159, Edge 159 and the Chromium of the tests made an MP4 (H.264, AAC, 720 × 1280 px) in 22–29 seconds. MP4, MOV and WebM all worked under the content policy of the site, and cancelling worked.
- Asked for the same quality, Chrome and Edge gave 8.6 MB and the Chromium of the tests 11.9 MB: a browser does not always keep to the size it is asked for.
- Putting the finished file together anew in Node, without recoding, took 70–150 ms and about 40 MB of memory.
- The package alone accepted a file cut in half, one with a damaged middle and one that lied about the size of its picture. Our own check of the same file found all three.

## Decision
- One new package, `mediabunny`, on the site and on the server. The site loads it only when somebody chooses a video.
- The browser makes an MP4 with H.264 and AAC, at most 720 × 1280 px, 30 frames a second and 10 MB. The quality depends on the length. A result over 10 MB is made again with a lower one.
- A browser that cannot make H.264 publishes only photos. One that cannot make AAC says so before publishing, and the video goes without sound.
- The first frame is sent as a photo of its own and is created anew like every photo. It is the cover of the video.
- The video goes the way of a photo: the body of one request through the site. The site waits up to 120 seconds for it, Next.js up to 130.
- The server copies only the pictures and the sound into a new file. Titles, places and other tracks stay behind. It refuses a file when:
  - it is not MP4 with one H.264 track and at most one AAC track;
  - the size written in the picture data itself, not only in the header, is over 720 × 1280 px;
  - the real length is over 60 full seconds, or differs from the declared one;
  - a piece of the video does not have the structure of H.264.
- Files are rebuilt one at a time, in the same queue as photos.

## Alternatives considered
- **`ffmpeg` on the server** — recodes everything, but a minute of video would take the free server many minutes and most of its memory.
- **`ffmpeg.wasm` in the browser** — about 30 MB to download, slower, and the content policy would have to allow WebAssembly.
- **`MediaRecorder`** — records in real time, so a minute takes a minute, and gives different formats in different browsers.
- **Straight to the storage by a signed link** — refused in ADR-0012: the storage would hold files nobody has checked.

## Consequences
- A picture spoiled inside a correct structure is not noticed: only decoding would show it. Such a video plays with defects, it harms nobody.
- Preparing takes about half of the length of the video on this computer and can take longer on a weak phone.
- Safari, Firefox and phones were not tried. As far as we know, some of them cannot make AAC, that is what the warning is for.
- Reels (012) can use the same way if its spec accepts it. A longer or better video would not fit into 10 MB.
