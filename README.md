# Booth

A calm, single-file host DJ web app for friend gatherings. One screen runs the party automatically, the full two-deck mixer is one click away under **Take over**, and guests add songs from their phones by scanning a QR code.

**Live:** https://prodteq.github.io/booth/

## Features

- **Calm host view + Take over:** Now playing, a timeline you can drag, a Pause key (`K`), countdown, one Mix key, and the queue by default; switch to **Take over** at any time for both decks, a hardware crossfader, fade length, and saved cue points.
- **Guests by QR code:** Open a party to show a QR code (also shown on **Full screen**). Guests add songs from their phones with per-guest turn limits, sent straight from phone to host. PeerJS's free public server introduces the two; for networks that block direct lines, set your own `ntfy` server in Settings. You can remove a guest or change the code at any time. The other phones follow by themselves.
- **Universal links & native YouTube:** Paste links from YouTube Music, YouTube, Spotify, or Apple Music, type for live YouTube suggestions, or connect Google / a free YouTube Data API v3 key to search inside Booth, browse your playlists and Liked Music in **Library**, let guests search by song name on their phones, and save the night's **Played** set list back to YouTube as a playlist.
- **Never go silent:** When the queue runs out, Booth adds one visible `Auto` pick from your played songs or a fallback playlist, and any person's request always jumps ahead of it.
- **Six transitions:** Blend, Layer, Quick, Cut, Drop, Slow-mo. Space mixes early; press again to land it.
- **Song shortcuts:** Save a song's start point ("Start here") and mix-out point ("Mix out here") once; Booth honours them every time.
- **Party extras:** Light, Dark, and Auto themes; hold `T` to duck the music for a toast; **Full screen** (`F`) for a TV with full-bleed crossfading video and the guest QR code. **TV** opens a second window for the room, so the controls stay on your screen. It has two views. *Crowd* shows the song, what is next, votes and the guest code. *Cinema* fills the wall with the record and moves it to the sound of the tab.
- **The crowd:** guests add songs, vote songs up, send reactions to the TV and share a YouTube playlist. You can turn votes and reactions off. The next song always stays put.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/booth.html in Chrome. Opening the file directly from disk won't play YouTube.

## Limits

- iPhone Safari blocks web volume control, so phone hosts fall back to clean cuts. Use a laptop or Android as the host.
- Use Chrome or Edge for hosting; Safari's autoplay policy can block the standby deck.
- Some uploaders block embedded playback; Booth skips those automatically.

## License

[MIT](LICENSE). Contributions are accepted under the same license.
