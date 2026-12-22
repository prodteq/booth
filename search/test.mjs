/* runs the server in Cloudflare's own engine, with a stand-in for YouTube */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Miniflare, Response} from 'miniflare';

const CODE = readFileSync(new URL('./worker.mjs', import.meta.url), 'utf8');
const PAGE = 'https://booth.example', SONGS = {
  dancing0001: ['ABBA - Dancing Queen (Official Music Video)', 'AbbaVEVO', 'PT3M52S'],
  dancing0002: ['Dancing in the Dark &amp; Loud', 'Bruce', 'PT4M1S'],
  blocked0001: ['Dancing Queen (blocked)', 'Label', 'PT3M', {embeddable: false}],
  adults00001: ['Dancing Queen (18+)', 'Label', 'PT3M', {}, {ytRating: 'ytAgeRestricted'}],
  halo0000001: ['Beyoncé – Halo', 'BeyoncéVEVO', 'PT4M22S'],
  tumhiho0001: ['तुम ही हो', 'Arijit Singh', 'PT4M22S'],
  charthit001: ['Number One', 'Somebody', 'PT1H2M3S']
};
const video = id => { const [title, channelTitle, duration, status = {}, contentRating = {}] = SONGS[id]; return {id, snippet: {title, channelTitle}, contentDetails: {duration, contentRating}, status: {embeddable: true, ...status}}; };

async function server(vars = {}, answer = {}, code = CODE) {
  const asked = [];
  const text = Object.entries({BOOTH_ORIGINS: 'https://other.example,' + PAGE, SEARCHES_A_DAY: '4', SEARCHES_A_HOME: '3', YT_KEY: 'test-key', ...vars}).map(([k, value]) => [k, {type: 'text', value}]);
  const mf = new Miniflare({unsafeInspectDurableObjects: true, workers: [{
    config: {
      name: 'booth-search', compatibilityDate: '2026-03-01',
      manifest: {mainModule: 'worker.mjs', modules: {'worker.mjs': {type: 'esm', contents: code}}},
      env: {...Object.fromEntries(text), FINDER: {type: 'durable-object', exportName: 'Finder', worker: 'booth-search'}},
      exports: {Finder: {type: 'durable-object', storage: 'sqlite'}}
    },
    dev: {stripCfConnectingIp: false, outboundService: {type: 'fetcher', handler: async req => {
      const u = new URL(req.url), p = u.searchParams, kind = u.pathname.split('/').pop();
      asked.push({kind, q: p.get('q'), region: p.get('regionCode'), key: req.headers.get('x-goog-api-key'), url: req.url});
      if (answer[kind]) return answer[kind](p);
      if (kind === 'videos') return Response.json({items: p.get('chart') ? [video('charthit001')] : p.get('id').split(',').map(video)});
      await new Promise(r => setTimeout(r, 60)); // long enough for a second phone to ask
      const word = /halo|tumhiho|dancing/.exec(p.get('q'))[0];
      return Response.json({items: Object.keys(SONGS).filter(id => id.startsWith(word) || (word === 'dancing' && /^(blocked|adults)/.test(id))).map(videoId => ({id: {videoId}}))});
    }}}
  }]});
  const get = async (query, {from = PAGE, ip = '1.2.3.4', country} = {}) => {
    const r = await mf.dispatchFetch('https://search.example/songs' + query, {headers: {...(from && {Origin: from}), 'CF-Connecting-IP': ip}, cf: country ? {country} : undefined});
    return {status: r.status, cors: r.headers.get('access-control-allow-origin'), ...(r.ok ? await r.json() : {})};
  };
  return {asked, get, mf, searches: () => asked.filter(a => a.kind === 'search').length, stop: () => mf.dispose()};
}
const run = (name, f, ...setup) => test(name, async () => { const s = await server(...setup); try { await f(s); } finally { await s.stop(); } });
const ids = r => r.songs.map(s => s.id);

run('answers once, then from memory, and leaves out what can’t play', async s => {
  const a = await s.get('?q=dancing+queen');
  assert.deepEqual(ids(a), ['dancing0001', 'dancing0002']);
  assert.deepEqual(a.songs[0], {id: 'dancing0001', title: 'ABBA - Dancing Queen (Official Music Video)', artist: 'AbbaVEVO', secs: 232});
  assert.equal(a.cors, PAGE);
  assert.deepEqual(ids(await s.get('?q=%20DANCING,%20Queen!')), ids(a));
  assert.equal(s.searches(), 1);
  assert.ok(s.asked.every(x => x.key === 'test-key' && !x.url.includes('test-key')), 'the key stays out of addresses');
});
run('two phones with one question use one search', async s => {
  const all = await Promise.all(['1.1.1.1', '2.2.2.2', '3.3.3.3'].map(ip => s.get('?q=dancing', {ip})));
  assert.ok(all.every(r => ids(r).length === 2)); assert.equal(s.searches(), 1);
});
run('typing never uses a search, and finds known songs by the start of a word', async s => {
  assert.deepEqual(ids(await s.get('?q=dan&now=1')), []);
  await s.get('?q=dancing'); await s.get('?q=halo'); await s.get('?q=tumhiho');
  assert.deepEqual(ids(await s.get('?q=queen+dan&now=1')), ['dancing0001']);
  assert.deepEqual(ids(await s.get('?q=danc&now=1')), ['dancing0001', 'dancing0002'], 'the official one first');
  assert.deepEqual(ids(await s.get('?q=beyonce&now=1')), ['halo0000001']);
  assert.deepEqual(ids(await s.get('?q=' + encodeURIComponent('तुम ही') + '&now=1')), ['tumhiho0001']);
  assert.deepEqual(ids(await s.get('?q=' + encodeURIComponent('"* OR NEAR(') + '&now=1')), []);
  assert.equal(s.searches(), 3);
});
run('one home can’t use up everybody’s searches, and the day has a limit', async s => {
  for (const q of ['dancing a', 'dancing b', 'dancing c']) assert.equal((await s.get('?q=' + q)).why, undefined);
  const home = await s.get('?q=dancing+queen');
  assert.equal(home.why, 'home'); assert.deepEqual(ids(home), ['dancing0001'], 'it still offers what it knows');
  assert.equal((await s.get('?q=dancing+d', {ip: '5.6.7.8'})).why, undefined);
  assert.equal((await s.get('?q=dancing+e', {ip: '9.9.9.9'})).why, 'day');
  assert.equal((await s.get('?q=dancing+a', {ip: '9.9.9.9'})).why, undefined, 'a known question still works');
  assert.equal(s.searches(), 4);
});
run('one IPv6 home is one home', async s => {
  for (const [i, q] of ['a', 'b', 'c'].entries()) await s.get('?q=dancing+' + q, {ip: '2001:db8:1:2:' + i + '::9'});
  assert.equal((await s.get('?q=dancing+d', {ip: '2001:db8:1:2:ffff::1'})).why, 'home');
});
run('one IPv6 home is one home when its address is shortened', async s => {
  for (const [q, ip] of [['a', '2001:db8::1'], ['b', '2001:db8::2'], ['c', '2001:db8:0:0:9:8:7:6']]) await s.get('?q=dancing+' + q, {ip});
  assert.equal((await s.get('?q=dancing+d', {ip: '2001:db8::5:6'})).why, 'home');
  assert.equal((await s.get('?q=dancing+d', {ip: '2001:db8:0:1::1'})).why, undefined, 'the neighbours are another home');
});
run('a home without searches left doesn’t hold up another one with the same question', async s => {
  for (const q of ['a', 'b', 'c']) await s.get('?q=dancing+' + q);
  const [mine, other] = await Promise.all([s.get('?q=halo'), s.get('?q=halo', {ip: '5.6.7.8'})]);
  assert.equal(mine.why, 'home'); assert.deepEqual([other.why, ids(other)], [undefined, ['halo0000001']]);
}, {SEARCHES_A_DAY: '9'});
run('only an empty question gets the chart', async s => {
  for (const q of ['??', '...', '❤️', '☀️']) assert.deepEqual(ids(await s.get('?now=1&q=' + encodeURIComponent(q))), []);
  assert.equal(s.asked.length, 0); assert.deepEqual(ids(await s.get('?q=%20')), ['charthit001']);
});
run('a short failure of YouTube doesn’t give a country the wrong chart for a day', async s => {
  assert.equal((await s.get('', {country: 'GB'})).why, 'down'); assert.equal((await s.get('', {country: 'GB'})).why, 'down');
  assert.deepEqual(s.asked.map(a => a.region), ['GB'], 'and it rests a while before it asks again');
}, {}, {videos: () => new Response('oops', {status: 502})});
run('stops for the day when YouTube says the searches are gone', async s => {
  assert.equal((await s.get('?q=dancing')).why, 'day'); assert.equal((await s.get('?q=halo')).why, 'day'); assert.equal(s.searches(), 1);
}, {}, {search: () => Response.json({error: {errors: [{reason: 'quotaExceeded'}]}}, {status: 403})});
run('says so when YouTube is down, and asks again later', async s => {
  assert.equal((await s.get('?q=dancing')).why, 'down'); assert.equal((await s.get('?q=dancing')).why, 'down'); assert.equal(s.searches(), 2);
}, {}, {search: () => new Response('<html>oops', {status: 502})});
run('shows the chart of the country, once a day, and fills the typing list', async s => {
  assert.deepEqual(ids(await s.get('', {country: 'IN'})), ['charthit001']); await s.get('', {country: 'IN'});
  assert.deepEqual(s.asked.map(a => a.region), ['IN']); assert.equal(s.searches(), 0);
  assert.equal((await s.get('?q=numb&now=1')).songs[0].secs, 3723);
});
run('uses the US chart for a country without one, and remembers that', async s => {
  for (let i = 0; i < 2; i++) assert.deepEqual(ids(await s.get('', {country: 'AQ'})), ['charthit001']);
  assert.deepEqual(s.asked.map(a => a.region), ['AQ', 'US']);
}, {}, {videos: p => p.get('regionCode') === 'AQ' ? Response.json({error: {errors: [{reason: 'invalidRegionCode'}]}}, {status: 400}) : Response.json({items: [video('charthit001')]})});
run('forgets songs and questions when their time is up', async s => {
  const db = await s.mf.unsafeGetDurableObjectStorage('booth-search', 'Finder', {name: 'all'});
  const left = async () => Object.values((await db.exec('SELECT (SELECT COUNT(*) FROM songs), (SELECT COUNT(*) FROM heard), (SELECT COUNT(*) FROM asks)'))[0]);
  await s.get('?q=dancing'); assert.deepEqual(await left(), [2, 2, 1]);
  await db.exec("INSERT INTO spent VALUES ('2020-01-01', 'somebody', 1)");
  for (let i = 0; i < 40 && (await left()).some(Boolean); i++) await new Promise(r => setTimeout(r, 100));
  assert.deepEqual(await left(), [0, 0, 0]); assert.equal((await db.exec("SELECT * FROM spent WHERE who = 'somebody'")).length, 0);
  await s.get('?q=dancing'); assert.equal(s.searches(), 2);
}, {}, {}, CODE.replace('DAY = 864e5, KEEP = 28 * DAY', 'DAY = 300, KEEP = 500'));
run('answers only Booth’s own pages', async s => {
  assert.equal((await s.get('?q=dancing', {from: 'https://evil.example'})).status, 403);
  assert.equal((await s.get('?q=dancing', {from: ''})).status, 403); assert.equal(s.asked.length, 0);
});
run('works without a key, and says search is off', async s => {
  assert.equal((await s.get('?q=dancing')).why, 'off'); assert.equal((await s.get('')).why, 'off'); assert.equal(s.asked.length, 0);
}, {YT_KEY: ''});
