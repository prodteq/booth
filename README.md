# Booth

A two-deck host DJ web app for friend gatherings. It runs in a laptop browser; guests queue songs by pasting YouTube / YouTube Music links.

**Live:** https://prodteq.github.io/booth/

## Features

- **Two decks** with a crossfader and a big Mix button.
- **Queue from your phone:** paste YouTube Music song or playlist links.
- **Six transitions:** Blend, Layer, Quick, Cut, Drop, Slow-mo.
- **Auto-mix** starts each blend before the song ends. Space mixes early.
- **Song shortcuts:** "Start here next time" skips slow intros.
- **Party extras:** hold T to duck the music for a toast; "Big screen" mode for a TV.
- **Apple Music links** are matched to the same song on YouTube (needs a free YouTube Data API v3 key, stored only in your browser).

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/booth.html in Chrome. Opening the file directly won't play YouTube.

## Limits

- iPhone Safari can't change volume, so transitions fall back to hard cuts. Use a laptop or Android.
- Use Chrome; Safari's autoplay blocking can stop the second deck.
- Some uploaders block embedded playback; those songs are skipped.
