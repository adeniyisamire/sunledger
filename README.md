# Sunledger

A dark, full-screen globe of the world's solar power. Spin it, play 25 years of change, ask a question, and estimate what panels would make anywhere.

![The globe answering "Which places on Earth use solar the most?"](docs/globe.png)

**Status:** version 0.3, not released. Nobody outside the project has used it yet.

## What it does

- **A real globe:** NASA satellite imagery with day and night where they are right now.
- **Three layers:** solar's share of electricity from 2000 to 2025, clear-sky sunlight month by month, and plain satellite. The first two play like a film.
- **Ask:** "Which places on Earth use solar?", "Compare India and China", "What size covers 9,000 kWh in Seattle?" The answer lights up the globe.
- **Estimate anywhere:** search 4,442 cities, type coordinates, or click the globe. It starts at Skyline High School in Sammamish, Washington.
- **Every direction at once:** a dial shows how well each slope and compass bearing would do.
- **Money and emissions:** each line says whether it was recorded, estimated or entered by you.
- **Adapts** to phones, tablets and large screens. It works without the globe if a browser can't draw it.

| Clear-sky sunlight in June | Satellite, with live day and night |
|---|---|
| ![](docs/sunlight.png) | ![](docs/satellite.png) |

## Real roofs

Sunledger has been compared with a simulation, but not with enough real panels. The **Real roofs** tab is how that gets fixed.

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

Over a year it came within 3.3% of a detailed hourly simulation at two sites, in eight directions each. Single months can be much further out. That test used the same sunlight for both, so it does not cover errors in NASA's record. Near Seattle, Sunledger's result is about a quarter above the local utility's rule of thumb, and the app says so. It has not been compared with meters on real roofs. It cannot see shade. The clear-sky layer is calculated, not observed. Treat estimates as first estimates, not quotes or financial advice.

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
| `npm run e2e:live` | Asks the real NASA service |
| `npm run build` | Type-check and build a static site in `dist/` |

To refresh the data, see `scripts/` and `validation/reference.py`.

## Privacy

Searching sends the place's coordinates to NASA. Nothing else leaves the browser, and nothing is stored.

## Credits

Directed by Samuel Adeniyi, a student at Skyline High School in Sammamish, Washington. The code was written with Claude, an AI assistant made by Anthropic. MIT licence for the code; the data keeps its own terms, listed in METHOD.md. NASA, Google and Skyline have not reviewed or endorsed this project.
