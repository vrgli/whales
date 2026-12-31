#!/usr/bin/env python3
"""Whales, the live market city: serves the page and fetches the market data. Python 3.9 or newer, nothing to install.

    python3 server.py            then open http://localhost:8793
    HOST=0.0.0.0 python3 server.py      also for the TV and phones in your own network
"""
import html, json, os, re, threading, time, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, quote

ROOT = os.path.dirname(os.path.abspath(__file__))
import sys; sys.path.insert(0, ROOT)
import futures as FU
ID = r'[a-z0-9\-]{1,80}'
PUBLIC = os.path.join(ROOT, 'public'); CACHE = os.path.join(ROOT, 'cache')
os.makedirs(CACHE, exist_ok=True)
DEFAULT = 'bitcoin,ethereum,solana,binancecoin,ripple,dogecoin,cardano,avalanche-2,chainlink,hyperliquid,sui,pepe'
TTL = int(os.environ.get('PRICE_TTL', '60'))
UA = {'User-Agent': 'whales-city/1.0', 'Accept': 'application/json'}
lock = threading.Lock()
ref = {'top': 0, 'tenth': 0}   # market cap of the largest and the tenth largest token, the scale for lot sizes

def reference():
    big = sorted((c.get('market_cap') or 0 for c in top250()), reverse=True)
    if len(big) >= 10: ref.update(top=big[0], tenth=big[9])
    return {'top': ref['top'], 'tenth': ref['tenth']}

def fetch(url, timeout=15):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()

def token(c):
    sp = (c.get('sparkline_in_7d') or {}).get('price') or []
    return {'id': c['id'], 'sym': c['symbol'].upper(), 'name': c['name'], 'price': c['current_price'],
            'ch24': c.get('price_change_percentage_24h_in_currency') or c.get('price_change_percentage_24h') or 0,
            'ch7d': c.get('price_change_percentage_7d_in_currency') or (100 * (c['current_price'] / sp[0] - 1) if sp and sp[0] else 0), 'mcap': c.get('market_cap') or 0, 'rank': c.get('market_cap_rank') or 999,
            'vol': c.get('total_volume') or 0, 'img': c.get('image'), 'spark': sp[::2],
            'hi': c.get('high_24h'), 'lo': c.get('low_24h'), 'ath': c.get('ath'), 'athch': c.get('ath_change_percentage'), 'athAt': (c.get('ath_date') or '')[:10],
            'circ': c.get('circulating_supply'), 'max': c.get('max_supply'), 'ch1h': c.get('price_change_percentage_1h_in_currency'),
            'ch30d': c.get('price_change_percentage_30d_in_currency'), 'ch1y': c.get('price_change_percentage_1y_in_currency')}

# Every city shares one download: the tokens anybody asked for in the last minutes go into a single request, because the free source refuses frequent ones.
ROWS = os.path.join(CACHE, 'rows.json'); pull = threading.Lock(); want = {}; tried = {'at': 0, 'ok': True}
try: rows = {k: (t, r) for k, (t, r) in json.load(open(ROWS)).items()}      # id -> (time, token, or None when the source does not know it)
except Exception: rows = {}

def refresh(ids):
    now = time.time(); others = [i for i, t in sorted(want.items(), key=lambda x: -x[1]) if i not in ids and now - t < 300]
    batch = (ids + others)[:150]; tried.update(at=now, ok=False)
    raw = json.loads(fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=250&ids=%s'
                           '&price_change_percentage=1h,24h,7d,30d,1y&sparkline=true' % ','.join(batch)))
    got = {c['id']: token(c) for c in raw if c.get('current_price') is not None}; now = time.time()
    with lock:
        for i in batch: rows[i] = (now, got.get(i) or (rows.get(i) or (0, None))[1])
        for i in [i for i, (t, _) in rows.items() if now - t > 7 * 86400]: del rows[i]
        keep = json.dumps(rows)
    tried['ok'] = True
    with open(ROWS + '.new', 'w') as f: f.write(keep)
    os.replace(ROWS + '.new', ROWS)

def prices(ids):
    L = list(dict.fromkeys(ids.split(','))); now = time.time()
    old = lambda: [i for i in L if time.time() - (rows.get(i) or (0, None))[0] >= TTL]
    with lock:
        for i in L: want[i] = now
        for i in [i for i, t in want.items() if now - t > 600]: del want[i]
    if old():
        with pull:
            for attempt in (0, 1):
                new = any(i not in rows for i in L)      # a token nobody has asked for yet: worth a second try
                if not old() or not (tried['ok'] or new or time.time() - tried['at'] > 20): break
                try: refresh(L); break
                except Exception as e:
                    print('prices', getattr(e, 'code', type(e).__name__), flush=True); big = {c['id']: c for c in top250()}
                    with lock:
                        for i in L:
                            if i in big and i not in rows and big[i].get('current_price') is not None: rows[i] = (now - TTL, token(big[i]))      # the list of the 250 largest already has a price
                    if attempt or all(i in rows for i in L): break
                    time.sleep(6)
    have = [rows[i] for i in L if i in rows and rows[i][1]]
    out = sorted((dict(r) for _, r in have), key=lambda r: -r['mcap']); at = min((t for t, _ in have), default=now)
    return {'at': int(at), 'stale': not out or time.time() - at > TTL + 45, 'tokens': out, 'ref': reference()}

def image(cid):
    path = os.path.join(CACHE, 'img-%s' % cid)
    if os.path.exists(path): return open(path, 'rb').read()
    pick = imgs.get(cid)
    if pick and pick.startswith('https://'): data = fetch(pick); open(path, 'wb').write(data); return data
    with lock: pools = [{'tokens': [r for _, r in rows.values() if r]}]
    for p in pools:
        for t in p['tokens']:
            if t['id'] == cid and t.get('img', '').startswith('https://'):
                data = fetch(t['img']); open(path, 'wb').write(data); return data
    return None

# ---------- headlines from public RSS feeds: title, source and time only ----------
FEEDS = [('CoinDesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/'), ('Cointelegraph', 'https://cointelegraph.com/rss'),
         ('Decrypt', 'https://decrypt.co/feed'), ('The Block', 'https://www.theblock.co/rss.xml'),
         ('Bitcoin Magazine', 'https://bitcoinmagazine.com/feed'), ('DL News', 'https://www.dlnews.com/arc/outboundfeeds/rss/')]
NEWS_TTL, NEWS_MAX, PER_SOURCE, MAX_AGE = 300, 12, 3, 48 * 3600
TOPIC = re.compile(r'crypto|bitcoin|\bbtc\b|ether|\beth\b|solana|\bxrp\b|token|stablecoin|blockchain|defi\b|web3|\bnft|wallet|coinbase|binance|zcash|mining|miner', re.I)
STOCK_FEEDS = [('CNBC', 'https://www.cnbc.com/id/20910258/device/rss/rss.html', 6), ('CNBC Tech', 'https://www.cnbc.com/id/19854910/device/rss/rss.html', 6), ('Investing.com', 'https://www.investing.com/rss/news_25.rss', 6)]
news_lock = threading.Lock(); NEWS = {False: ({'at': 0, 'payload': None}, FEEDS), True: ({'at': 0, 'payload': None}, STOCK_FEEDS)}

def feed(src):
    name, url = src[:2]
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA['User-Agent']}), timeout=8) as r: raw = r.read(3_000_000)
        if b'<!DOCTYPE' in raw or b'<!ENTITY' in raw: return []      # plain feeds only, no entity tricks
        out = []
        for it in ET.fromstring(raw).iter('item'):
            title = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', html.unescape(it.findtext('title') or ''))).strip()[:220]
            try: at = int(parsedate_to_datetime(it.findtext('pubDate')).timestamp())
            except Exception: continue
            about = ' '.join([title, it.findtext('description') or ''] + [c.text or '' for c in it.findall('category')])
            if title and (len(src) > 2 or TOPIC.search(about)): out.append({'title': title, 'source': name, 'at': min(at, int(time.time()))})
        return sorted(out, key=lambda n: -n['at'])[:src[2] if len(src) > 2 else PER_SOURCE]
    except Exception: return []

def news(stocks=False):
    path = os.path.join(CACHE, 'news-stocks.json' if stocks else 'news.json'); news_mem, feeds = NEWS[stocks]
    with news_lock:
        now = time.time()
        if news_mem['payload'] and now - news_mem['at'] < NEWS_TTL: return news_mem['payload']
        with ThreadPoolExecutor(len(feeds)) as ex: items = [n for part in ex.map(feed, feeds) for n in part]
        items = sorted((n for n in items if now - n['at'] < MAX_AGE), key=lambda n: -n['at'])[:NEWS_MAX]
        if items:
            payload = {'at': int(now), 'stale': False, 'items': items}; json.dump(payload, open(path, 'w'))
        else:
            try: payload = json.load(open(path)); payload['stale'] = True
            except Exception: payload = {'at': int(now), 'stale': True, 'items': []}
        news_mem.update(at=now, payload=payload); return payload

# ---------- market-wide numbers: total value, dominance, fear and greed, bitcoin network fee ----------
def cached(key, ttl, make):
    """One value per key, refreshed at most every ttl seconds; the last good value survives an outage."""
    with lock: hit = aux.get(key)
    if hit and time.time() - hit[0] < ttl: return hit[1]
    if SHARE and key in KEEP:      # a second copy on the same machine reads the lists of the first one instead of asking the free source again
        try:
            f = os.path.join(SHARE, 'keep-%s.json' % key)
            if time.time() - os.path.getmtime(f) < 900: return json.load(open(f))
        except Exception: pass
    try: val = make()
    except Exception:
        val = hit[1] if hit else None
        if val is None and key in KEEP:
            try: val = json.load(open(os.path.join(CACHE, 'keep-%s.json' % key)))
            except Exception: pass
        failed = True
    else:
        failed = False
        if key in KEEP: json.dump(val, open(os.path.join(CACHE, 'keep-%s.json' % key), 'w'))
    with lock:
        if len(aux) > 2000: aux.clear()
        aux[key] = (time.time() if not failed else time.time() - ttl + min(ttl, 60), val)
    return val
SHARE = os.environ.get('SHARE_CACHE'); aux = {}; KEEP = ('memes', 'global', 'top250')      # these survive a restart

def top250():      # one request serves the token picker, the market change and the widgets
    return cached('top250', 120, lambda: json.loads(fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1&sparkline=true'))) or []
def coins(): return top250()[:100]
# ---------- the other data sets: memecoins from the same source as the coins, futures from futures.py ----------
SETS = ('coins', 'memes', 'perps', 'stocks')
def watch():      # what the widgets can follow: the 250 largest coins and the stocks, each with a small chart of the last day
    C = []
    for c in top250():
        if not re.fullmatch(ID, c['id']) or not c.get('current_price') or re.search(r'xstock|bstocks|tokenized', c['name'], re.I): continue      # copies of stocks; the real ones follow below
        sp = ((c.get('sparkline_in_7d') or {}).get('price') or [])[-25:]
        C.append({'id': c['id'], 'sym': c['symbol'].upper(), 'name': c['name'], 'price': c['current_price'], 'ch24': round(c.get('price_change_percentage_24h') or 0, 2), 'rank': c.get('market_cap_rank'), 'img': c.get('image'), 'spark': [float('%.4g' % v) for v in sp[::2]]})
    try: st = [{'id': t['id'], 'sym': t['sym'], 'name': t['name'], 'price': t['price'], 'ch24': t['ch24'], 'rank': None, 'set': 'stocks', 'spark': [float('%.5g' % v) for v in (t.get('spark') or [])[-13:]]} for t in FU.prices('stocks')['tokens']]
    except Exception: st = []
    mm = set(memes().split(',')); dd = set(DEFAULT.split(','))
    return {'at': int(time.time()), 'items': [({**c, 'set': 'coins'} if c['id'] in dd else {**c, 'set': 'memes'} if c['id'] in mm else c) for c in C] + st}
def memes():
    def make():
        d = json.loads(fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=meme-token&order=market_cap_desc&per_page=50&page=1'))
        ok = [c['id'] for c in d if re.fullmatch(r'[a-z0-9]{2,10}', c['symbol']) and 'peg' not in c['id'] and re.fullmatch(ID, c['id']) and (c.get('total_volume') or 0) > 0.005 * (c.get('market_cap') or 1e18)][:14]
        if len(ok) < 6: raise ValueError('too few')
        return ','.join(ok)
    return cached('memes', 3600, make) or 'dogecoin,shiba-inu,pepe,official-trump,spx6900,pudgy-penguins,bonk,floki,dogwifcoin'
def meme_prices():
    d = prices(memes()); T = sorted((dict(t) for t in d['tokens']), key=lambda t: -t['mcap'])
    for i, t in enumerate(T): t['rank'] = i + 1
    return {**d, 'tokens': T, 'ref': {'top': T[0]['mcap'], 'tenth': T[min(9, len(T) - 1)]['mcap']} if T else None}
def meme_market():
    T = meme_prices()['tokens']
    if not T: return {}
    m = sum(t['mcap'] for t in T); up, dn = max(T, key=lambda t: t['ch24']), min(T, key=lambda t: t['ch24']); pc = lambda v: ('+' if v >= 0 else '−') + '%.1f%%' % abs(v); w = market()
    return {**w, 'title': 'MEMECOINS', 'mcap': m, 'vol': sum(t['vol'] for t in T), 'ch24': sum(t['ch24'] * t['mcap'] for t in T) / m, 'rows': [['Biggest', T[0]['sym'] + ' %.0f%%' % (100 * T[0]['mcap'] / m)], ['Best today', up['sym'] + ' ' + pc(up['ch24'])], ['Worst today', dn['sym'] + ' ' + pc(dn['ch24'])]]}
imgs = {}
def search(q):
    def row(c):
        img = c.get('image') or c.get('large') or c.get('thumb')
        if img and len(imgs) < 20000: imgs[c['id']] = img
        return {'id': c['id'], 'sym': c['symbol'].upper(), 'name': c['name'], 'rank': c.get('market_cap_rank')}
    if not q: return [row(c) for c in coins()]
    got = cached('q' + q, 3600, lambda: json.loads(fetch('https://api.coingecko.com/api/v3/search?query=' + quote(q)))['coins'])
    if got is None: return [row(c) for c in coins() if q in c['name'].lower() or q in c['symbol'].lower()]
    return [row(c) for c in got if re.fullmatch(ID, c['id'])][:40]

def top100():      # the ready-made global change lags by hours, so weigh the 100 largest coins ourselves
    d = coins()
    a = [(x['market_cap'], x['price_change_percentage_24h']) for x in d if x.get('market_cap') and x.get('price_change_percentage_24h') is not None]
    return 100 * (sum(m for m, _ in a) / sum(m / (1 + c / 100) for m, c in a) - 1)


def market():
    g = cached('global', 300, lambda: json.loads(fetch('https://api.coingecko.com/api/v3/global'))['data']) or {}
    f = cached('fng', 1800, lambda: json.loads(fetch('https://api.alternative.me/fng/?limit=1'))['data'][0]) or {}
    m = cached('fee', 120, lambda: json.loads(fetch('https://mempool.space/api/v1/fees/recommended', 8))) or {}
    pct = g.get('market_cap_percentage') or {}
    return {'mcap': (g.get('total_market_cap') or {}).get('usd'), 'vol': (g.get('total_volume') or {}).get('usd'), 'ch24': cached('top100', 300, top100),
            'btc': pct.get('btc'), 'eth': pct.get('eth'), 'fng': int(f['value']) if f.get('value') else None, 'fngText': f.get('value_classification'), 'fee': m.get('fastestFee')}

# ---------- exchange data (public market-data endpoint, no account): large trades and price history ----------
BX = 'https://data-api.binance.vision/api/v3/'
def symbols(ids): return [(t['id'], t['sym'], t.get('vol') or 0) for t in prices(ids)['tokens'] if re.fullmatch(r'[A-Z0-9]{2,12}', t['sym']) and t['sym'] not in ('USDT', 'USDC', 'DAI')]

def big_trades(tok):
    cid, sym, vol = tok
    def make():
        raw = json.loads(fetch(BX + 'aggTrades?symbol=%sUSDT&limit=1000' % sym, 8)); orders = {}
        for a in raw:      # fills of one order share the same millisecond and side
            k = (a['T'], a['m']); orders[k] = orders.get(k, 0) + float(a['p']) * float(a['q'])
        floor = max(40_000, min(400_000, vol * 1.2e-5)); known = seen.setdefault(sym, {})
        for (at, sell), usd in orders.items():
            if usd >= floor: known['%d%s' % (at, 's' if sell else 'b')] = {'id': cid, 'sym': sym, 'side': 'sell' if sell else 'buy', 'usd': round(usd), 'at': at // 1000}
        for k in [k for k, v in known.items() if time.time() - v['at'] > 900]: del known[k]
        return list(known.values())
    return cached('agg' + sym, 15, make) or []
seen = {}

def whales(ids):
    with ThreadPoolExecutor(8) as ex: found = [w for part in ex.map(big_trades, symbols(ids)) for w in part]
    return {'at': int(time.time()), 'items': sorted(found, key=lambda w: -w['at'])[:40]}

def history(ids, rng):
    iv = '15m' if rng == '24h' else '1h'      # 193 candles: the period shown plus the day before it, needed for the 24h change
    def one(tok):
        def make():
            try: raw = json.loads(fetch(BX + 'klines?symbol=%sUSDT&interval=%s&limit=193' % (tok[1], iv), 10))
            except Exception: return FU.series(tok[1] + 'USDT', iv)      # not on the spot market: the futures price tells the same story
            return {'t': [k[0] // 1000 for k in raw], 'p': [float(k[4]) for k in raw], 'q': [round(float(k[7])) for k in raw]}
        return tok[0], cached('k' + iv + tok[1], 300, make)
    with ThreadPoolExecutor(8) as ex: got = {k: v for k, v in ex.map(one, symbols(ids)) if v and len(v['p']) == 193}
    return {'range': rng, 'perDay': 96 if rng == '24h' else 24, 'tokens': got}

FU.setup(fetch, cached, coins)

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=PUBLIC, **k)
    def log_message(self, *a): pass
    def send(self, code, body, ctype, cache='no-store'):
        self.send_response(code); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', cache); self.end_headers(); self.wfile.write(body)
    def end_headers(self):
        if not self.path.startswith('/api/'): self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff'); self.send_header('X-Frame-Options', 'DENY'); self.send_header('Referrer-Policy', 'same-origin')
        super().end_headers()
    def js(self, code, obj, *cookies): return self.reply(code, [('Content-Type', 'application/json'), *(('Set-Cookie', c) for c in cookies)], json.dumps(obj).encode())
    def reply(self, code, headers, body=b''):
        self.send_response(code)
        for k, v in headers: self.send_header(k, v)
        self.send_header('Cache-Control', 'no-store'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        u = urlparse(self.path)
        if u.path == '/api/logos': return self.js(200, {c['symbol'].lower(): c['image'] for c in reversed(coins()) if c.get('image')})
        if u.path == '/api/watch':
            w = watch()
            if len(w['items']) < 50: return self.js(503, {'error': 'no data yet'})
            for c in w['items']:
                if c.get('img') and len(imgs) < 20000: imgs[c['id']] = c['img']
            return self.js(200, w)
        if u.path == '/api/search':
            t = (parse_qs(u.query).get('q') or [''])[0].strip().lower()[:40]; return self.js(200, {'items': search(t)})
        q = parse_qs(u.query); which = (q.get('set') or ['coins'])[0]
        if which not in SETS: return self.js(400, {'error': 'unknown data set'})
        if which != 'coins' and u.path in ('/api/prices', '/api/market', '/api/whales', '/api/history'):
            rng = (q.get('range') or ['24h'])[0]; what = u.path[5:]
            if rng not in ('24h', '7d'): return self.js(400, {'error': 'bad request'})
            if which == 'memes': return self.js(200, {'prices': meme_prices, 'market': meme_market, 'whales': lambda: whales(memes()), 'history': lambda: history(memes(), rng)}[what]())
            return self.js(200, {'prices': FU.prices, 'market': FU.market, 'whales': FU.trades}[what](which) if what != 'history' else FU.history(which, rng))
        if u.path == '/api/prices':
            ids = (parse_qs(u.query).get('ids') or [DEFAULT])[0].lower()
            if not re.fullmatch(r'[a-z0-9\-]+(,[a-z0-9\-]+){0,35}', ids): return self.send(400, b'{"error":"bad ids"}', 'application/json')
            return self.send(200, json.dumps(prices(ids)).encode(), 'application/json')
        if u.path == '/api/market': return self.send(200, json.dumps(market()).encode(), 'application/json')
        if u.path in ('/api/whales', '/api/history'):
            q = parse_qs(u.query); ids = (q.get('ids') or [DEFAULT])[0].lower(); rng = (q.get('range') or ['24h'])[0]
            if not re.fullmatch(r'[a-z0-9\-]+(,[a-z0-9\-]+){0,35}', ids) or rng not in ('24h', '7d'): return self.send(400, b'{"error":"bad request"}', 'application/json')
            return self.send(200, json.dumps(whales(ids) if u.path == '/api/whales' else history(ids, rng)).encode(), 'application/json')
        if u.path == '/api/news': return self.send(200, json.dumps(news(which == 'stocks')).encode(), 'application/json')
        if u.path.startswith('/api/img/'):
            cid = u.path[9:]
            if cid.startswith('st-'): return self.send(404, b'', 'text/plain')      # no company logos, the letter stands in
            if cid.startswith('pf-'): cid = next((c['id'] for c in coins() if c['symbol'].lower() == cid[3:]), cid)
            if not re.fullmatch(r'[a-z0-9\-]+', cid): return self.send(400, b'', 'text/plain')
            try: data = image(cid)
            except Exception: data = None
            if not data: return self.send(404, b'', 'text/plain')
            ctype = 'image/png' if data[:4] == b'\x89PNG' else 'image/webp' if data[8:12] == b'WEBP' else 'image/jpeg'
            return self.send(200, data, ctype, 'max-age=86400')
        return super().do_GET()

if __name__ == '__main__':
    host, port = os.environ.get('HOST', '127.0.0.1'), int(os.environ.get('PORT', '8793'))
    print('The city is open: http://localhost:%d' % port, flush=True)
    try: ThreadingHTTPServer((host, port), H).serve_forever()
    except KeyboardInterrupt: pass
