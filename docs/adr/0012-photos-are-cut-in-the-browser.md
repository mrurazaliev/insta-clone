# ADR-0012: A photo is cut in the browser, goes through the site, and is created anew on the server

- **Status:** accepted
- **Date:** 2026-12-24

## Context
A person picks up to 30 files of up to 10 MB and 50 megapixels each. The post keeps only the framed part, at most 1080 px wide, and a small copy (005-AC11, 005-AC29). Free Render gives the server little memory and a small share of a processor. The server answers only requests that come through the site (ADR-0009), where Next.js keeps at most 10 MB of a body and waits 30 seconds for the server. ADR-0001 left it to feature 005 to decide how photos are sent.

We measured on this computer, with `sharp` 0.35.6. A framed photo costs the server about 45 ms of processor time and 3 MB of memory. A 50-megapixel original costs up to 800 ms and 236 MB, depending on the format.

## Decision
- The browser draws the framed part on a canvas, at most 1080 px wide, and sends it as JPEG. Usually this is a few hundred kilobytes instead of megabytes. The preview and the cut use the same calculation, so the author gets what they saw.
- The photo is the body of `POST /api/photos`, without a form around it, and goes through the site as every other request. `next.config.ts` lets 11 MB through and waits 70 seconds, so a file that is too large still gets a clear answer from the server.
- The server trusts none of this. It looks at the first bytes, the weight and the number of pixels, and creates both sizes anew with `sharp`. Photo data such as the place and the camera is not copied.
- The server works on one photo at a time and takes at most 8 into work. The rest get `service_unavailable` before their body is read.
- New package on the server: `sharp`. The site gets no new packages: moving, zooming and sorting are our own small code.

## Alternatives considered
- **Send the originals and cut on the server** — up to 300 MB for one post through two sleeping free services, and every large photo costs the server seconds and up to half of its memory.
- **Upload from the browser straight to the storage by a signed link** — the storage would hold files nobody has checked, the server would have to download each of them, and the browser would need one more allowed address.
- **Only the browser prepares the photo** — whoever skips the window could store anything (R-061).
- **`react-easy-crop` and `dnd-kit`** — four more packages for about a hundred lines. `dnd-kit` has had no release for two years.

## Consequences
- A photo is compressed twice. At the chosen quality the difference is not visible.
- A photo that was cut off halfway opens in browsers with an empty lower part. The author sees it in the frame and it is published as seen.
- A browser that forbids reading a canvas (Tor, Firefox with `resistFingerprinting`) cannot publish photos correctly.
- Stories (010) can use the same way. Videos (012) cannot: they are too large for it and need their own decision.
