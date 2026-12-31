"""Data sets built on public futures market data: crypto perpetuals, and futures on stocks and metals. No account, no key."""
import json, math, re, time
from concurrent.futures import ThreadPoolExecutor
FX = 'https://fapi.binance.com/'
N = 14
STOCKS = {'NVDA': 'Nvidia', 'GOOGL': 'Alphabet', 'TSLA': 'Tesla', 'AAPL': 'Apple', 'MSFT': 'Microsoft', 'AMZN': 'Amazon', 'META': 'Meta', 'MSTR': 'Strategy', 'COIN': 'Coinbase',
          'CRCL': 'Circle', 'HOOD': 'Robinhood', 'AMD': 'AMD', 'INTC': 'Intel', 'PLTR': 'Palantir', 'QQQ': 'Nasdaq 100 fund', 'SPY': 'S&P 500 fund', 'XAU': 'Gold', 'XAG': 'Silver'}
LABEL = {'XAU': 'GOLD', 'XAG': 'SILVER'}
fetch = cached = coins = None      # handed over by server.py
def setup(f, c, k): global fetch, cached, coins; fetch, cached, coins = f, c, k
def get(path, timeout=10): return json.loads(fetch(FX + path, timeout))
def pool(fn, items):
    with ThreadPoolExecutor(8) as ex: return list(ex.map(fn, items))

def tickers(): return cached('fx-tick', 30, lambda: {t['symbol']: t for t in get('fapi/v1/ticker/24hr')}) or {}
def premium(): return cached('fx-prem', 60, lambda: {t['symbol']: t for t in get('fapi/v1/premiumIndex')}) or {}
def interest(s): return cached('fx-oi' + s, 60, lambda: float(get('fapi/v1/openInterest?symbol=' + s, 8)['openInterest'])) or 0
def split(s):      # 1000PEPEUSDT is a contract on a thousand PEPE
    m = re.fullmatch(r'(1000000|1000)?([A-Z0-9]{1,14})USDT', s); return (m[2], int(m[1] or 1)) if m else (s, 1)

def members(which):      # who lives in the city: the 14 with the largest open interest, looked at once an hour so the streets stay put
    def make():
        info = {x['symbol']: x for x in get('fapi/v1/exchangeInfo', 15)['symbols'] if x['status'] == 'TRADING'}; T = tickers()
        if which == 'stocks': c = [s + 'USDT' for s in STOCKS if s + 'USDT' in info]
        else:
            c = [s for s, x in info.items() if x['contractType'] == 'PERPETUAL' and x['underlyingType'] == 'COIN' and x['quoteAsset'] == 'USDT' and re.fullmatch(r'[A-Z0-9]+', s)]
            c = sorted((s for s in c if s in T), key=lambda s: -float(T[s]['quoteVolume']))[:32]
        size = dict(zip(c, pool(interest, c))); got = sorted((s for s in c if s in T and size[s]), key=lambda s: -size[s] * float(T[s]['lastPrice']))[:N]
        if len(got) < 6: raise ValueError('too few contracts')
        return got
    return cached('fx-set-' + which, 3600, make) or []

def slow(s):      # numbers that change slowly: a week of hourly prices and a year of daily ones, and how many accounts are long
    def make():
        h = [float(k[4]) for k in get('fapi/v1/klines?symbol=%s&interval=1h&limit=169' % s)]; d = get('fapi/v1/klines?symbol=%s&interval=1d&limit=366' % s)
        try: long = float(get('futures/data/globalLongShortAccountRatio?symbol=%s&period=1h&limit=1' % s)[0]['longAccount']) * 100
        except Exception: long = None
        return {'h': h, 'd': [float(k[4]) for k in d], 'top': max(float(k[2]) for k in d), 'long': long}
    return cached('fx-slow' + s, 600, make) or {'h': [], 'd': [], 'top': None, 'long': None}

def prices(which):
    def make():
        T, P, S = tickers(), premium(), members(which); oi, sl = pool(interest, S), pool(slow, S); names = {c['symbol'].upper(): c['name'] for c in reversed(coins())}; out = []
        for s, o, w in zip(S, oi, sl):
            t = T.get(s)
            if not t or not o: continue
            sym, m = split(s); p = float(t['lastPrice']); back = lambda a, n: (p / a[-1 - n] - 1) * 100 if len(a) > n else None
            out.append({'id': ('st-' if which == 'stocks' else 'pf-') + sym.lower(), 'sym': LABEL.get(sym, sym), 'name': STOCKS.get(sym) if which == 'stocks' else names.get(sym, sym), 'price': p / m, 'ch24': float(t['priceChangePercent']),
                        'mcap': o * p, 'vol': float(t['quoteVolume']), 'hi': float(t['highPrice']) / m, 'lo': float(t['lowPrice']) / m, 'spark': w['h'][::2], 'ch1h': back(w['h'], 1), 'ch7d': back(w['h'], 168) or 0, 'ch30d': back(w['d'], 30),
                        'ath': w['top'] / m if w['top'] else None, 'fund': float(P[s]['lastFundingRate']) * 100 if s in P else None, 'long': w['long']})
        if len(out) < 6: raise ValueError('no data')
        out.sort(key=lambda x: -x['mcap'])
        for i, x in enumerate(out): x['rank'] = i + 1
        return {'at': int(time.time()), 'stale': False, 'tokens': out, 'ref': {'top': out[0]['mcap'], 'tenth': out[min(9, len(out) - 1)]['mcap']}}
    d = cached('fx-prices-' + which, 40, make)
    if not d: return {'at': int(time.time()), 'stale': True, 'tokens': [], 'error': 'futures feed unavailable'}
    return {**d, 'stale': time.time() - d['at'] > 300}

def market(which):
    T = prices(which)['tokens']
    if not T: return {}
    size = sum(t['mcap'] for t in T); w = lambda k: (lambda a: sum(t[k] * t['mcap'] for t in a) / sum(t['mcap'] for t in a) if a else None)([t for t in T if t.get(k) is not None]); f, l = w('fund'), w('long')
    up, dn = max(T, key=lambda t: t['ch24']), min(T, key=lambda t: t['ch24']); pc = lambda v: ('+' if v >= 0 else '−') + '%.1f%%' % abs(v)
    return {'title': 'OPEN INTEREST', 'mcap': size, 'vol': sum(t['vol'] for t in T), 'ch24': w('ch24'), 'rows': [['Funding rate', '–' if f is None else ('+' if f >= 0 else '−') + '%.4f%%' % abs(f)], ['Best today', up['sym'] + ' ' + pc(up['ch24'])], ['Worst today', dn['sym'] + ' ' + pc(dn['ch24'])]],
            'gauge': None if l is None else {'label': 'Accounts long', 'v': round(l), 'text': 'mostly long' if l > 55 else 'mostly short' if l < 45 else 'evenly split', 'hub': 'LONG' if l > 55 else 'SHORT' if l < 45 else 'EVEN'}}

def trades(which):      # orders that are large for their market
    def one(s):
        sym, _ = split(s); vol = float((tickers().get(s) or {}).get('quoteVolume') or 0)
        def make():
            orders = {}
            for a in get('fapi/v1/aggTrades?symbol=%s&limit=1000' % s, 8): k = (a['T'], a['m']); orders[k] = orders.get(k, 0) + float(a['p']) * float(a['q'])
            floor = max(60_000, min(1_500_000, vol * 2e-4)); return [{'id': ('st-' if which == 'stocks' else 'pf-') + sym.lower(), 'sym': LABEL.get(sym, sym), 'side': 'sell' if m else 'buy', 'usd': round(u), 'at': at // 1000} for (at, m), u in orders.items() if u >= floor and time.time() - at / 1000 < 900]
        return cached('fx-agg' + s, 60, make) or []
    return {'at': int(time.time()), 'items': sorted((w for p in pool(one, members(which)) for w in p), key=lambda w: -w['at'])[:40]}

def series(s, iv, size=False):      # 193 steps of price and volume, and of open interest where the tower size should follow it
    def make():
        raw = get('fapi/v1/klines?symbol=%s&interval=%s&limit=193' % (s, iv)); d = {'t': [k[0] // 1000 for k in raw], 'p': [float(k[4]) for k in raw], 'q': [round(float(k[7])) for k in raw]}
        if size:
            try:
                o = sorted((x['timestamp'] // 1000, float(x['sumOpenInterestValue'])) for x in get('futures/data/openInterestHist?symbol=%s&period=%s&limit=200' % (s, iv))); i, cur, m = 0, o[0][1], []
                for t in d['t']:
                    while i < len(o) and o[i][0] <= t: cur = o[i][1]; i += 1
                    m.append(round(cur))
                d['m'] = m
            except Exception: pass
        return d
    return cached('fx-k%s%s%d' % (iv, s, size), 300, make)

def history(which, rng):
    iv = '15m' if rng == '24h' else '1h'; S = members(which); got = pool(lambda s: series(s, iv, True), S)
    return {'range': rng, 'perDay': 96 if rng == '24h' else 24, 'tokens': {('st-' if which == 'stocks' else 'pf-') + split(s)[0].lower(): v for s, v in zip(S, got) if v and len(v['p']) == 193}}
