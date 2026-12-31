# Whales: the live market city

The market as a city you can look at. Every coin is a tower: green when it climbs, red when it falls, and whales fly in with the big trades.

**See it live: [vrg.li/whales](https://vrg.li/whales/)**

![The city by day](docs/city.jpg)

## Run it

You need Python 3 and a browser. Nothing to install, no account, no API key.

```
git clone https://github.com/vrgli/whales.git
cd whales
python3 server.py
```

Open http://localhost:8793. The first prices can take a minute, because the free price source limits how often anyone may ask.

To see it on a TV or phone in your own network, start it with `HOST=0.0.0.0 python3 server.py` and open `http://<your computer>:8793/?tv=1` there. It is made for your own network: it has no protection against heavy use by strangers.

The download is about 130 MB. Nearly all of it is music; the city also runs without `public/music/*.mp3`, just quietly.

## How to read the city

| You see | It means |
|---|---|
| A taller tower | Larger market cap (open interest for futures) |
| More lit windows | More trading |
| Green or red bars | Price up or down in 24 hours; the longer the bar, the bigger the move |
| The building joins in, walls crack | A really big move |
| A whale with a banner | A large trade just happened: green bought, red sold |
| Weather and music | The mood of the whole market |

![A whale brings a buy order](docs/whale.jpg)

There are four cities: coins, memecoins, perpetual futures, and stocks. There is also a replay of the last 24 hours or 7 days, a cinematic mode that runs by itself, a photo mode and widgets.

## Options in the address

| Add to the address | What it does |
|---|---|
| `?set=memes`, `perps`, `stocks` | Start with another city |
| `?ids=bitcoin,solana,dogecoin` | Your own choice of coins, by their CoinGecko id |
| `?cinema=1` | Start in cinematic mode |
| `?tv=1`, `?light=1` | Lighter versions for TVs and small computers |
| `?hour=21` | Fix the time of day |
| `?mood=-1` to `?mood=1` | Try a market feeling, from crash to rally |
| `?demo` | Made-up prices, and a whale every half minute |

Join several with `&`, for example `?set=stocks&cinema=1`.

## Settings of the server

| Variable | Default | |
|---|---|---|
| `PORT` | `8793` | |
| `HOST` | `127.0.0.1` | `0.0.0.0` opens it to your network |
| `PRICE_TTL` | `60` | Seconds between price updates. Raise it if the price source refuses |

## What is inside

Plain JavaScript with [three.js](https://threejs.org), no build step: change a file and reload.

- `server.py`, `futures.py`: serve the page, fetch and cache the market data
- `public/city.js`: the core, with towers, streets and camera
- `public/toon.js`, `soft.js`, `ink.js`, `paper.css`: the drawn look and the exact green and red
- `public/show.js`, `banner.js`: the whales and what they carry
- `public/stunts.js`: fireworks and the fire brigade
- `public/sky.js`, `festive.js`, `audio.js`: weather, holidays, music
- `public/cinema.js`, `recap.js`, `photo.js`, `widgets.js`: the features behind the buttons
- `public/ui.js`, `ui.css`, `icons.js`: buttons, panels and drawings
- `public/compat.js`: keeps older TV browsers working

Your computer talks to CoinGecko, Binance market data, alternative.me, mempool.space and a few public news feeds. Nothing is sent to VRG.

## Good to know

This is a picture of the market, not financial advice. Prices can be late or wrong. The data belongs to its sources and has their terms: check them before you use this commercially.

## Licence

MIT plus one condition, see [LICENSE.md](LICENSE.md): a usable copy keeps a visible "A VRG app" credit linking to https://vrg.li. It is in the guide of the city.
Music, fonts and three.js keep their own licences, see [CREDITS.md](CREDITS.md).

More from VRG: [apps](https://github.com/vrgli/apps) · [games](https://github.com/vrgli/games) · [Telegram](https://vrg.li/telegram) · [Bluesky](https://vrg.li/bluesky) · [Mastodon](https://vrg.li/mastodon)
