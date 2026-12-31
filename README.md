# Sunledger

**Made by Samuel Adeniyi** · [Open the website](https://adeniyisamire.github.io/sunledger/)

What could the sun do for your city? A globe of 31,585 places, with small towns in every US state. Search one and fly down to its lights, see its sunlight through the year, and estimate what solar panels would make there.

![The front page: a globe of cities coloured by what panels could make in each](docs/site.png)

**Status:** version 0.7. First made public on December 24, 2026. Nobody outside the project has tested it yet.

## What it does

- **Every city of 50,000 people or more**, as a point of light coloured by what one kilowatt of panels could make there in a year. Click one or search for it.
- **Small towns in every US state:** 19,993 places of 500 to 50,000 people, in search, on the globe close up, and listed state by state.
- **What it’s worth where you live:** each state’s output beside its average home electricity price, from the US Energy Information Administration.
- **Close up:** the globe flies down to the city and loads NASA's pictures of the land and its night lights.
- **City facts:** sunlight by month beside a cloudless sky, rank among all cities, a city abroad with a similar year of sun, local time, sunrise and sunset, weather, people and neighbours.
- **Real sunlight, bundled:** NASA POWER's monthly averages for the whole planet, 2001 to 2025, come with the site, so looking up a city needs no request to a data service. [Privacy](#privacy) says what does leave the browser.
- **25 years of change:** solar's share of each country's electricity from 2000 to 2025, played like a film.
- **Ask:** "What are the best cities for solar panels?", "Compare India and China", "What size covers 9,000 kWh in Seattle?" The answer lights up the globe.
- **Every direction at once:** a dial shows how well each slope and compass bearing would do.
- **Money and emissions:** each line says whether it came from satellites, was estimated, or was entered by you.
- **Adapts** to phones, tablets and large screens. It works without the globe if a browser can't draw it.

![Seattle close up, with NASA's night lights and the facts panel](docs/city.jpg)

| Solar's share of electricity | Sunlight in June, cloud included |
|---|---|
| ![](docs/globe.png) | ![](docs/sunlight.png) |

## Real roofs

Sunledger has been compared with a simulation, but not with enough real panels. The **Roofs** tab is how that gets fixed.

1. Someone types what their panels made last year, and sees how far off the estimate was. This needs no account and sends nothing.
2. If they choose to, they open a filled-in GitHub form and submit it. It shows the array, the output and only a square about 110 km wide.
3. A [workflow](.github/workflows/roofs.yml) checks the reading against NASA's record and replies.
4. The owner reads it and comments `/accept`. Only then is it added to [`src/lib/roofs.json`](src/lib/roofs.json), which is open data.

Nothing is claimed about real-world accuracy until 20 unshaded roofs are in. There are no trackers, and visits, searches and typing are not recorded. The sharing form appears only on the published website.

To remove a reading, its author can ask on their post, and the owner deletes the line from the file.

## Where the AI is, and isn't

AI never does the arithmetic. Language models make mistakes with numbers, and this model has been tested.

- **On this website** the Ask panel uses written rules, and says so.
- **On claude.ai** the same code notices that Claude is available. Claude reads the question, calls Sunledger's own functions ([`src/lib/ask.ts`](src/lib/ask.ts)) and writes the answer. Nobody's API key is stored.

## How accurate it is

| Compared with | Result |
|---|---|
| [PVWatts](https://pvwatts.nlr.gov), the US government's calculator, in 25 cities on five continents | Within 7% in 22. **11% high in Sammamish**, near Seattle, and in Nairobi. 9% high in London |
| A detailed hourly simulation at two US sites, eight directions each | Within 3.4% over a year. Single months up to 29% out |
| Meters on real roofs | Not done. 20 readings are needed |

Sunlight on flat ground was also compared by itself, before any panel is involved. In Nairobi and London most of the gap is already there. In Sammamish about half is, and the cause of the rest is not known. The app says so near Seattle and shows the local utility's lower figure. PVWatts had no answer for São Paulo, so nowhere in South America has been compared. [METHOD.md](METHOD.md) has every city and how to repeat the check.

Sunledger cannot see shade. NASA's sunlight is an average over about 100 km, and the clear-sky outline is calculated, not observed. Close-up pictures load from NASA's image service, which can see which area was asked for. Treat results as first estimates, not quotes or financial advice.

## Run it

Needs Node 22 or later.

```sh
npm install
npm run dev
```

| Command | Purpose |
|---|---|
| `npm test` | Unit tests, including the comparison with pvlib |
| `npx playwright install chromium && npm run e2e` | Browser tests |
| `npm run e2e:other` | The same browser tests in Firefox and WebKit, Safari's engine |
| `npm run e2e:live` | Loads real close-up pictures from NASA |
| `npm run checked` | Recomputes the city comparison shown on the website |
| `npm run build` | Type-check and build a static site in `dist/` |

To refresh NASA's record and the lists of cities and towns, run the **NASA record** workflow, then `npx tsx scripts/citysun.ts`. State prices are typed into `scripts/prices.json` from [EIA's table](https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a). Other data is in `scripts/` and `validation/reference.py`.

## Privacy

What you type stays in your browser, and so do the sums. Close-up pictures load from NASA's image service, so NASA can see which area the globe is showing, but not the words you typed. Your choice of units is remembered in your own browser. GitHub hosts the site and, like any web host, can see visitors' IP addresses. If you choose to share a roof reading, it becomes a public GitHub post.

## Credits

Directed by Samuel Adeniyi, a high school student. The code was written with Claude, an AI assistant made by Anthropic. MIT licence for the code; the data keeps its own terms, listed in METHOD.md. This is an independent student project, not a NASA or Google product. NASA's POWER team answered Samuel's questions about why some cities read high.
