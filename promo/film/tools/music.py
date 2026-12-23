"""Makes the film's music options and sound effects with ElevenLabs.
Run from the repo root with ELEVENLABS_API_KEY in the environment: python3 promo/film/tools/music.py
Writes promo/film/assets/audio/. Never prints or saves the key."""
import json, os, sys
from elevenlabs.client import ElevenLabs

OUT = 'promo/film/assets/audio'
os.makedirs(OUT, exist_ok=True)
el = ElevenLabs(api_key=os.environ['ELEVENLABS_API_KEY'])

# 120 BPM, a bar is 2 s. The drop must land at exactly 4.0 s, when the Mix key is pressed.
SECTIONS = [
    ('Intro: a dark, quiet room. Only a soft filtered kick pulse and warm vinyl crackle, tension building for two bars, a tiny pause right before the drop', 4000, ['sparse', 'filtered', 'anticipation'], ['vocals', 'full drums']),
    ('Drop: the full groove arrives at once on the first beat, four-on-the-floor kick, warm round bass, crisp claps, wide and glossy', 6000, ['punchy', 'glossy', 'wide stereo'], ['vocals', 'distortion']),
    ('Groove: the same beat keeps rolling, a catchy melodic hook joins, playful and confident', 10000, ['catchy hook', 'bouncy'], ['vocals']),
    ('Groove continues with small fills every two bars, energy steady', 6000, ['steady', 'tight'], ['vocals']),
    ('Breakdown: drums thin out to hats and claps, bass filtered, then a short riser for the last bar', 4000, ['filtered', 'riser'], ['vocals']),
    ('Peak: biggest energy of the track, hook and full drums, wordless crowd-like vocal chops', 6000, ['euphoric', 'peak energy'], ['lyrics', 'words']),
    ('Outro: groove resolves, elements fall away bar by bar, ends on one clean final hit and a short ring-out', 10000, ['resolving', 'clean ending'], ['vocals', 'fade-out to silence too early']),
]
STYLES = {
    'desi-house': ['desi house', 'tabla and dhol percussion layers', 'sitar pluck hook', '120 BPM', 'instrumental', 'premium product film'],
    'afro-house': ['afro house', 'congas and shakers', 'marimba hook', 'deep warm bass', '120 BPM', 'instrumental', 'premium product film'],
    'pop-house': ['clean pop house', 'bright piano chords', 'glossy synth plucks', '120 BPM', 'instrumental', 'Apple style product launch film'],
}
for name, styles in STYLES.items():
    if os.path.exists(f'{OUT}/music-{name}.mp3'): continue  # made on an earlier run
    # the plan's shape changed between SDK versions: try the newest first, then the older one, then one prompt
    plans = [
        {'chunks': [{'text': text, 'durationMs': ms, 'positiveStyles': styles + pos, 'negativeStyles': ['vocals with lyrics', 'lo-fi', 'muddy mix'] + neg} for text, ms, pos, neg in SECTIONS]},
        {'positive_global_styles': styles, 'negative_global_styles': ['vocals with lyrics', 'lo-fi', 'muddy mix'],
         'sections': [{'section_name': f'part {i + 1}', 'positive_local_styles': pos + [text], 'negative_local_styles': neg, 'duration_ms': ms, 'lines': []} for i, (text, ms, pos, neg) in enumerate(SECTIONS)]},
    ]
    audio = None
    for plan in plans:
        try:
            audio = b''.join(el.music.compose(composition_plan=plan, model_id='music_v2_5')); break
        except Exception as e:
            print(name, 'plan refused:', str(e)[:300], file=sys.stderr)
    if audio is None:
        prompt = ', '.join(styles) + '. ' + ' '.join(f'({ms / 1000:.0f}s) {t}.' for t, ms, _, _ in SECTIONS)
        audio = b''.join(el.music.compose(prompt=prompt, music_length_ms=46000, model_id='music_v2_5'))
    with open(f'{OUT}/music-{name}.mp3', 'wb') as f:
        f.write(audio)
    print('ok', name)

SFX = {
    'key-press': ('a single satisfying mechanical key press click, deep and soft, close up', 0.6),
    'needle-drop': ('vinyl needle drop thump into a deep sub bass impact, cinematic', 1.5),
    'whoosh-1': ('fast clean airy whoosh, sleek product film transition', 0.8),
    'whoosh-2': ('short deep swoosh pass by, cinematic, clean', 0.8),
    'scratch': ('short DJ vinyl scratch, two quick strokes', 0.8),
    'riser': ('short white noise riser building for two seconds into silence', 2.0),
    'pop': ('soft bubbly UI pop, friendly, clean', 0.5),
    'scan': ('short bright digital scan beep chirp, clean, friendly', 0.6),
}
for name, (text, sec) in SFX.items():
    if os.path.exists(f'{OUT}/sfx-{name}.mp3'): continue  # made on an earlier run
    audio = el.text_to_sound_effects.convert(text=text, duration_seconds=sec, prompt_influence=0.6)
    with open(f'{OUT}/sfx-{name}.mp3', 'wb') as f:
        for chunk in audio:
            f.write(chunk)
    print('ok sfx', name)
