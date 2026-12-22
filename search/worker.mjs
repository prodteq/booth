/* Booth's song search. It keeps the YouTube key off the page, and asks YouTube each question once.
   GET /songs?q=words        the full answer; may use one of the day's searches
   GET /songs?q=words&now=1  only what Booth already knows, for each letter typed
   GET /songs                the music chart of the visitor's country */
import {DurableObject} from 'cloudflare:workers';

const DAY = 864e5, KEEP = 28 * DAY; // YouTube lets an app keep results for 30 days; the clean-up runs once a day
const CHART = 'US', words = s => s.normalize('NFD').replace(/[\u0300-\u036f'’`]/g, '').normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => /[\p{L}\p{N}]/u.test(w)).join(' ');
const today = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Los_Angeles'}); // YouTube's day starts at midnight there

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin');
    if (request.method !== 'GET' || url.pathname !== '/songs') return new Response('Not found', {status: 404});
    if (!env.BOOTH_ORIGINS.split(',').includes(origin)) return new Response('Origin denied', {status: 403});
    const q = (url.searchParams.get('q') || '').slice(0, 80);
    const now = url.searchParams.has('now');
    const body = await env.FINDER.getByName('all').find(q.trim(), now, await visitor(request, env), request.cf?.country || CHART);
    return Response.json(body, {headers: {'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Cache-Control': now || body.why ? 'no-store' : 'private, max-age=3600'}});
  }
};

/* a name for one home or phone that means nothing the next day: the key salts it, and the address is not kept */
async function visitor(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode([env.YT_KEY, today(), ip.includes(':') ? home(ip) : ip].join()));
  return [...new Uint8Array(hash).slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* the first half of an IPv6 address is the home, the second half the device. "::" stands for as many zeros as fit */
const home = ip => { const [a, b] = ip.split('::').map(s => s ? s.split(':') : []); return [...a, ...Array(b ? 8 - a.length - b.length : 0).fill('0'), ...b || []].slice(0, 4).join(':'); };

export class Finder extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql; this.asking = new Map(); this.rest = 0;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS songs (n INTEGER PRIMARY KEY, id TEXT UNIQUE, title TEXT, artist TEXT, secs INTEGER, at INTEGER);
      CREATE VIRTUAL TABLE IF NOT EXISTS heard USING fts5(t);
      CREATE TABLE IF NOT EXISTS asks (q TEXT PRIMARY KEY, at INTEGER, ids TEXT);
      CREATE TABLE IF NOT EXISTS spent (day TEXT, who TEXT, n INTEGER, PRIMARY KEY (day, who))`);
  }

  find(raw, now, who, country) {
    if (!raw) return this.once('#' + country, () => this.chart(country));
    const q = words(raw) || raw, songs = this.saved(q, KEEP); // a name can be "???"
    if (songs) return {songs};
    if (now) return {songs: this.known(q)};
    const why = !this.asking.has(q) && this.spend(who);
    return why ? {songs: this.known(q), why} : this.once(q, () => this.search(q, raw));
  }

  /* two phones with the same question wait for one answer */
  once(q, ask) {
    if (!this.asking.has(q)) this.asking.set(q, ask().finally(() => { this.asking.delete(q); return this.wake(); }));
    return this.asking.get(q);
  }

  async search(q, raw) {
    try {
      const found = await this.youtube('search', {part: 'id', type: 'video', videoEmbeddable: 'true', maxResults: 12, q: raw});
      const ids = (found.items || []).map(x => x.id?.videoId).filter(Boolean);
      this.keep(q, ids.length ? await this.youtube('videos', {part: 'snippet,contentDetails,status', id: ids.join()}) : {});
      return {songs: this.saved(q, KEEP)};
    } catch (e) {
      if (e.reason === 'quotaExceeded') this.count('youtube', 1000);
      console.error('search', e.message, e.reason || '');
      return {songs: this.known(q), why: e.reason === 'quotaExceeded' ? 'day' : 'down'};
    }
  }

  /* one unit of the 10,000 that searches don't touch */
  async chart(country) {
    const q = '#' + country, songs = this.saved(q, DAY);
    if (songs) return {songs};
    if (!this.env.YT_KEY) return {songs: [], why: 'off'};
    if (Date.now() < this.rest) return {songs: this.saved(q, KEEP) || this.saved('#' + CHART, KEEP) || [], why: 'down'};
    try {
      this.keep(q, await this.youtube('videos', {part: 'snippet,contentDetails,status', chart: 'mostPopular', videoCategoryId: '10', regionCode: country, maxResults: 50}));
    } catch (e) {
      console.error('chart', country, e.message, e.reason || '');
      if (country === CHART || !/region|chart/i.test(e.reason)) { this.rest = Date.now() + 6e4; return this.chart(country); }
      const other = await this.once('#' + CHART, () => this.chart(CHART));
      if (!other.why) this.sql.exec('INSERT OR REPLACE INTO asks VALUES (?, ?, ?)', q, Date.now(), JSON.stringify(other.songs.map(s => s.id))); // not every country has a chart
      return other;
    }
    return {songs: this.saved(q, DAY)};
  }

  async youtube(path, params) {
    const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams(params), {headers: {'X-Goog-Api-Key': this.env.YT_KEY}, signal: AbortSignal.timeout(8000)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error('YouTube ' + r.status), {reason: j.error?.errors?.[0]?.reason});
    return j;
  }

  /* why this search can't go to YouTube, or nothing when it can */
  spend(who) {
    if (!this.env.YT_KEY) return 'off';
    const {all, mine} = this.sql.exec('SELECT TOTAL(n) AS "all", TOTAL(n) FILTER (WHERE who = ?) AS mine FROM spent WHERE day = ?', who, today()).one();
    if (all >= +this.env.SEARCHES_A_DAY) return 'day';
    if (mine >= +this.env.SEARCHES_A_HOME) return 'home';
    this.count(who, 1);
  }
  count(who, n) { this.sql.exec('INSERT INTO spent VALUES (?, ?, ?) ON CONFLICT (day, who) DO UPDATE SET n = n + excluded.n', today(), who, n); }

  keep(q, found) { this.ctx.storage.transactionSync(() => {
    const at = Date.now(), ids = [];
    for (const v of found.items || []) {
      if (v.status?.embeddable === false || v.contentDetails?.contentRating?.ytRating === 'ytAgeRestricted') continue; // neither plays outside YouTube
      const title = v.snippet.title.slice(0, 200), artist = v.snippet.channelTitle.slice(0, 100);
      const n = this.sql.exec(`INSERT INTO songs (id, title, artist, secs, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE
        SET title = excluded.title, artist = excluded.artist, secs = excluded.secs, at = excluded.at RETURNING n`, v.id, title, artist, seconds(v.contentDetails?.duration), at).one().n;
      this.sql.exec('INSERT OR REPLACE INTO heard (rowid, t) VALUES (?, ?)', n, words(title + ' ' + artist));
      ids.push(v.id);
    }
    this.sql.exec('INSERT OR REPLACE INTO asks VALUES (?, ?, ?)', q, at, JSON.stringify(ids.slice(0, 12)));
  }); }

  saved(q, age) {
    const [ask] = this.sql.exec('SELECT ids FROM asks WHERE q = ? AND at > ?', q, Date.now() - age);
    return ask && JSON.parse(ask.ids).flatMap(id => [...this.sql.exec('SELECT id, title, artist, secs FROM songs WHERE id = ?', id)]);
  }
  known(q) {
    if (q.length < 2 || !words(q)) return [];
    const match = q.split(' ').slice(0, 8).map(w => `"${w}"*`).join(' '); // 40 at most, before the join: one letter can match thousands, and the free plan counts each row
    return [...this.sql.exec(`WITH hits AS (SELECT rowid AS n, rank AS r FROM heard WHERE heard MATCH ? ORDER BY rank LIMIT 40) SELECT id, title, artist, secs FROM hits JOIN songs USING (n)
      WHERE at > ? ORDER BY artist LIKE '%vevo' OR artist LIKE '% - topic' DESC, r LIMIT 8`, match, Date.now() - KEEP)];
  }

  /* once a day it forgets what is too old */
  async wake() { if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + DAY); }
  async alarm() {
    const old = Date.now() - KEEP;
    this.sql.exec('DELETE FROM heard WHERE rowid IN (SELECT n FROM songs WHERE at <= ?)', old);
    this.sql.exec('DELETE FROM songs WHERE at <= ?', old);
    this.sql.exec('DELETE FROM asks WHERE at <= ?', old);
    this.sql.exec('DELETE FROM spent WHERE day <> ?', today());
    if (this.sql.exec('SELECT EXISTS (SELECT 1 FROM songs) + EXISTS (SELECT 1 FROM asks) + EXISTS (SELECT 1 FROM spent) AS n').one().n) await this.wake();
  }
}

const seconds = iso => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
