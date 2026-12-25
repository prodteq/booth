# Booth

A calm, single-file host DJ web app for friend gatherings. One screen runs the party automatically, the full two-deck mixer is one click away under **Take over**, and guests add songs from their phones by scanning a QR code.

**Live:** https://vibemydj.com/

## Who's building Booth

Booth is built by [Abhinav Singh](https://www.linkedin.com/in/abhinavsingh91/) and [Siddhartha Chaturvedi](https://www.linkedin.com/in/sidcai/). It came out of a jam between two friends who love hosting parties and kept running into the same problem: whoever has the aux cord becomes the DJ for the night, and everyone else has to shout requests. Booth lets the host relax and the whole room shape the music.

## Features

- **Calm host view + Take over:** Now playing, a timeline you can drag, a Pause key (`K`), countdown, one Mix key, and the queue by default; switch to **Take over** at any time for both decks, a hardware crossfader, fade length, and saved cue points.
- **Guests by QR code:** Open a party to show a QR code (also shown on **Full screen**). Guests add songs from their phones with per-guest turn limits, sent straight from phone to host. PeerJS's free public server introduces the two; for networks that block direct lines, set your own `ntfy` server in Settings. You can remove a guest or change the code at any time. The other phones follow by themselves.
- **Universal links & native YouTube:** Paste links from YouTube Music, YouTube, Spotify, or Apple Music, type for live YouTube suggestions, or connect Google / a free YouTube Data API v3 key to search inside Booth, browse your playlists and Liked Music in **Library**, let guests search by song name on their phones, and save the night's **Played** set list back to YouTube as a playlist.
- **Never go silent:** When the queue runs out, Booth adds one visible `Auto` pick from your played songs or a fallback playlist, and any person's request always jumps ahead of it.
- **Six transitions:** Blend, Layer, Quick, Cut, Drop, Slow-mo. Space mixes early; press again to land it.
- **Matched beats:** Press **Match beats** and Booth hears its own tab, learns each song's beat and brings the next song in on it. Press **Sound check** before the party so that even the first mixes match. Chrome and Edge only.
- **Auto-DJ:** Booth picks the best fit by speed and key among the next few songs. Votes come first. You can turn it off in **Take over**.
- **Ads out of the way:** Without YouTube Premium, the next song's ad plays early and silently in a corner while the live song carries on.
- **Song shortcuts:** Save a song's start point ("Start here") and mix-out point ("Mix out here") once; Booth honours them every time.
- **Party extras:** Light, Dark, and Auto themes; hold `T` to duck the music for a toast; **Full screen** (`F`) for a TV with full-bleed crossfading video and the guest QR code. **TV** opens a second window for the room, so the controls stay on your screen. It has two views. *Crowd* shows the song, what is next, votes and the guest code. *Cinema* fills the wall with the record and moves it to the sound of the tab.
- **The crowd:** guests add songs, vote songs up, send reactions to the TV and share a YouTube playlist. You can turn votes and reactions off. Votes never move the next song. Guests' searches go through your laptop, so they also find songs from your public playlists.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/booth.html in Chrome. Opening the file directly from disk won't play YouTube.

Every pull request gets its own Cloudflare preview link (wrangler.json).

## Search server

vibemydj.com already uses a hosted search server (Cloudflare Worker booth-search), so hosts and guests can search by song name with nothing to set up.

For people running their own copy, `search/` is a small Cloudflare Worker. It holds one YouTube key, so hosts and guests can search by name with nothing to set up. It fits Cloudflare's free plan.

1. In [Google Cloud](https://console.cloud.google.com), make a project, enable **YouTube Data API v3** and create an API key. Restrict the key to that API. Do not restrict it to websites: the server uses it.
2. In `search/wrangler.toml`, set `BOOTH_ORIGINS` to the address of your Booth page.
3. From `search/`, run `npx wrangler deploy`, then `npx wrangler secret put YT_KEY`.
4. In `booth.html`, set `FINDER` to the address of the Worker.

YouTube gives a project 100 searches a day. The server asks each question once, keeps the answer for four weeks and lists known songs while people type. When the searches are used up, known songs still come up and YouTube links still work. `npm test` runs the server on your computer with a stand-in for YouTube.

## Privacy

- Booth uses YouTube API Services. [YouTube's terms](https://www.youtube.com/t/terms) and [Google's privacy policy](https://policies.google.com/privacy) apply.
- What you type in the search field goes to YouTube for suggestions, and to Booth's search server if there is one. The server also uses your country, to show what is popular there.
- The search server keeps the words and the songs it found for up to 29 days after it last asked YouTube. It does not keep who asked. To share the day's searches fairly, it counts them per network under a code that it deletes after about two days.
- When you paste a link, Booth asks Spotify, Apple, YouTube or noembed.com for the song's name.
- **Match beats** and **Sound check** listen to the Booth tab only after you press Share. The sound stays in your browser. Booth keeps the beat it found, not the sound.
- For a song's speed and key, Booth sends its name and artist to [MusicBrainz](https://musicbrainz.org) and [AcousticBrainz](https://acousticbrainz.org). These figures do not come from YouTube.
- Guests' searches go to the host's browser. It answers with songs from the host's public playlists, the queue and this party's played songs, and asks YouTube or the search server for the rest. Private playlists and Liked Music are not shared.
- Names, songs and votes go from the guest's phone to the host's browser, which shows them to the party. PeerJS's public server introduces the two, or the `ntfy` server that the host sets.

## Limits

- iPhone Safari blocks web volume control, so phone hosts fall back to clean cuts. Use a laptop or Android as the host.
- Use Chrome or Edge for hosting; Safari's autoplay policy can block the standby deck.
- Some uploaders block embedded playback; Booth skips those automatically.

## License

[MIT](LICENSE). Contributions are accepted under the same license.
