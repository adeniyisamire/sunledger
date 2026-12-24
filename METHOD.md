# Method, data and checks

## Data

| What | Source | Kind |
|---|---|---|
| Monthly sunlight on flat ground and air temperature | [NASA POWER](https://power.larc.nasa.gov) climatology, fetched by the reader's browser for one point | Satellite observations processed by NASA's models |
| Solar share, solar per person, grid carbon by country | [Our World in Data energy dataset](https://github.com/owid/energy-data), from Ember and the Energy Institute, fetched 23 December 2026 | National statistics and estimates |
| Cities of 100,000 people or more | GeoNames (CC BY 4.0), through the `all-the-cities` package | |
| Haze and elevation for the clear-sky layer | Maps bundled with pvlib (Linke turbidity from SoDa) | |
| Earth images | NASA Blue Marble and night lights, from the `three-globe` package | |
| Country outlines | Natural Earth, through `world-atlas` | |

"Recorded" in the app means the figure comes from one of these. It does not mean someone measured it at the reader's address.

## Model

For each month's representative day (Klein, 1977):

1. Sunlight above the atmosphere, from latitude and date.
2. Scattered share of the month's light (Erbs, Klein and Duffie, 1982).
3. Light spread over the day in 15-minute steps (Collares-Pereira and Rabl, 1979).
4. Light on the tilted panel (Hay and Davies, 1980), with a ground reflectance of 0.2.
5. Reflection loss (ASHRAE, b0 = 0.05; 5% for scattered light).
6. Heat: cells at a nominal 48 °C, output falling 0.35% per °C above 25.
7. Inverter at 96%, then the reader's own loss figure.

Money uses level prices and 0.5% less output each year for 25 years, with no interest, tax, repairs or incentives.

## Clear-sky layer

`scripts/clearsky.py` works out cloud-free sunlight for each month on a 2-degree grid with the Ineichen and Perez model. That model runs too bright on high ground, so each day is capped at 0.80 of the sunlight above the atmosphere, plus 0.00002 per metre. The layer shows how the seasons move and gives an upper limit: a typed sunlight figure above it is refused. It is not used for estimates.

## Checks against pvlib

`validation/reference.py` runs an hour-by-hour simulation in [pvlib](https://pvlib-python.readthedocs.io) with typical-year weather for two US sites, then gives Sunledger only the monthly averages. The unit tests compare the two.

| Site | Directions tested | Largest gap over a year | Largest gap in one month |
|---|---|---|---|
| Greensboro, North Carolina | 8 | 3.3% (30° facing north) | 26% (30° facing north) |
| Sand Point, Alaska | 8 | 1.9% (30° facing west) | 23% (upright facing south) |

This shows the simple model agrees with a detailed one that shares some assumptions, such as the loss figures. It has **not** been compared with meters on real arrays, or tested against the detailed model outside the United States.

## Checks against real roofs

Each accepted reading is one finished year from one fixed array. Its estimate is recomputed on GitHub with the same model, NASA's long-term record for the rounded place, and 14% losses, whatever losses the person had chosen. The result reported is the middle value of real output divided by estimate, with the range that holds the middle half. Shaded arrays are listed but left out of it.

Limits: people choose to take part, which may favour well-kept systems. One year's weather can differ from the long-term record by several percent. Nobody inspects the panels, so sizes and directions are taken on trust.

## Known gaps

**Seattle looks too high.** For 5 kW facing south at 25° near Sammamish, the model with NASA's record gives 6,333 kWh a year, or 1,267 for each kW. [Seattle City Light](https://seattle.gov/city-light/business-solutions/renewable-energy-services/solar-programs-for-businesses) says an unshaded system typically makes about 1,000. The likely cause is the sunlight record, which averages over a wide area, but that has not been shown. The app prints this check beside any estimate near Seattle. Local figures are kept in `src/lib/local.ts`, and other cities have not been compared yet.

No shade, mountains, snow cover, local dust, or difference between morning and afternoon cloud. "Grid emissions matched" uses the average grid, not the power stations that solar would actually displace.
