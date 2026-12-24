# Sunledger

Estimate what solar panels would make, save and avoid anywhere on Earth. Every figure says where it comes from: a public record, an estimate, or you.

![A five-kilowatt array on the direction dial, with its yearly output](docs/estimate.png)

**Status:** version 0.1, not released. Nobody outside the project has used it yet.

## Who it is for

Students, schools, households and community groups who want a first answer they can check before talking to an installer.

## What it does

- **Any place:** search 4,442 cities, type coordinates, or click the map. Sunlight comes live from NASA POWER.
- **Every direction at once:** a dial shows how well each slope and compass direction would do. Drag the dot to turn the array.
- **Suggestions:** found by re-running the estimate with one thing changed, such as a steeper slope for winter.
- **A ledger:** output, use, value, payback and emissions, each with its source.
- **Countries:** a map, a comparison since 2000 and a table for 213 countries and territories.
- **Take it with you:** CSV downloads and a printable report.

The suggestions are calculations, not AI. The method can be read in [METHOD.md](METHOD.md) and in about 100 lines of [`src/lib/solar.ts`](src/lib/solar.ts).

## How accurate it is

Over a year it came within 3.3% of a detailed hourly simulation at two sites, in eight directions each. Single months can be much further out. It has not been compared with meters on real roofs. It cannot see shade. Treat it as a first estimate, not a quote or financial advice.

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

To refresh the data, see `scripts/countries.py`, `scripts/cities.cjs` and `validation/reference.py`.

## Privacy

Searching sends the place's coordinates to NASA. Nothing else leaves the browser, and nothing is stored.

## Credits

Directed by Samuel Adeniyi. The code was written with Claude, an AI assistant made by Anthropic. MIT licence for the code; the data keeps its own terms, listed in METHOD.md.
