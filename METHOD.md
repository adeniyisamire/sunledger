# Method, data and checks

## Data

| What | Source | Kind |
|---|---|---|
| Monthly sunlight on flat ground and air temperature | [NASA POWER](https://power.larc.nasa.gov) version 10 climatology, 2001 to 2025, bundled as `public/nasa.png` by `scripts/nasa.py` | Satellite observations processed by NASA's models |
| Solar share, solar per person, grid carbon by country | [Our World in Data energy dataset](https://github.com/owid/energy-data), from Ember and the Energy Institute, fetched 23 December 2026 | National statistics and estimates |
| Cities of 50,000 people or more, with region, time zone and height | GeoNames (CC BY 4.0) | |
| US places of 500 to 50,000 people | GeoNames (CC BY 4.0) | |
| Home electricity price by state, October 2026 | [US Energy Information Administration](https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_6_a), Electric Power Monthly, Table 5.6.A | Preliminary survey estimates |
| Close-up pictures | [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api): Blue Marble and Black Marble 2016 | Satellite pictures |
| Haze and elevation for the clear-sky layer | Maps bundled with pvlib (Linke turbidity from SoDa) | |
| Earth images | NASA Blue Marble and night lights, from the `three-globe` package | |
| Country outlines | Natural Earth, through `world-atlas` | |

"Satellite" in the app marks sunlight from NASA POWER. It is an estimate NASA works out from satellites over a grid square, not a measurement at the reader's address. NASA compares it with ground stations to learn how far off it can be.

## Model

For each month's representative day (Klein, 1977):

1. Sunlight above the atmosphere, from latitude and date.
2. Scattered share of the month's light (Erbs, Klein and Duffie, 1982).
3. Light spread over the day in 15-minute steps (Collares-Pereira and Rabl, 1979).
4. Light on the tilted panel (Hay and Davies, 1980), with a ground reflectance of 0.2.
5. Reflection loss (ASHRAE, b0 = 0.05; 5% for scattered light).
6. Heat: cells at a nominal 48 °C, output falling 0.35% per °C above 25.
7. Weak light: panels lose a little efficiency below full sun (Marion, 2008), set at 2.5% less output at a fifth of full sun.
8. The reader's own loss figure, then an inverter that is 96% efficient at its rating and worse at part load (PVWatts version 5), sized at one watt for each 1.2 watts of panel.

Money uses level prices and 0.5% less output each year for 25 years, with no interest, tax, repairs or incentives.

## The bundled record

`public/nasa.png` holds twelve months on a one-degree grid. Red is sunlight in steps of 0.04 kWh/m² a day, green is air temperature in half degrees, and blue is cloud cover in half percents. When it was built on 23 December 2026, NASA's own service was asked for eight places from Quito to London. Sunlight and cloud matched to the last digit shown. Rounding to these steps moves a yearly estimate by about 0.3% or less in the cities checked.

NASA's temperatures are finer, at about half a degree. Averaged to one degree they were up to 4.6°C off, at Quito. So each city carries its own correction. A point clicked away from a listed city has none, which can move an estimate by about 2% in mountains.

Each city's yearly figure is for one kilowatt at its best fixed angle, with 14% losses, from the same model (`scripts/citysun.ts`). A test checks that they agree.

## Small towns and states

`public/towns.json` lists 19,993 US places. Adding them makes a town easier to find. It does not make the sunlight finer: NASA's figure still covers a one-degree square, about 60 miles, so towns close together share it. Small differences between them come from latitude and temperature.

A state's yearly figure is the average over its listed places, weighted by people. "Worth up to" multiplies that by the state's average home price for one month. It assumes the home uses every kWh itself. It ignores the cost of the panels, and any lower rate a utility pays for power sent back, so it is a ceiling and not a forecast.

## Clear-sky layer

`scripts/clearsky.py` works out cloud-free sunlight for each month on a 2-degree grid with the Ineichen and Perez model. That model runs too bright on high ground, so each day is capped at 0.80 of the sunlight above the atmosphere, plus 0.00002 per metre. The layer shows how the seasons move and gives an upper limit: a typed sunlight figure above it is refused. It is not used for estimates.

## Checks against pvlib

`validation/reference.py` runs an hour-by-hour simulation in [pvlib](https://pvlib-python.readthedocs.io) with typical-year weather for two US sites, then gives Sunledger only the monthly averages. The unit tests compare the two.

| Site | Directions tested | Largest gap over a year | Largest gap in one month |
|---|---|---|---|
| Greensboro, North Carolina | 8 | 3.4% (30° facing north) | 29% (30° facing north) |
| Sand Point, Alaska | 8 | 1.9% (30° facing west) | 24% (upright facing south) |

Both sides use the same heat, weak-light, inverter and loss formulas. So this tests the shortcut of using one typical day a month, and not whether those formulas are right.

## Checks against PVWatts

`validation/cities.ts` compares yearly output for each kW, at 30° facing the equator, with 14% losses. PVWatts uses its own weather record and its own model, so this is a more independent test. "Light alone" compares only the sunlight reaching the panel, which separates errors in the weather record from errors in the model.

**First eight, used to find the problem.** Typical gap 4%, largest 12%.

| City | Sunledger, kWh per kW | PVWatts | Gap | Light alone |
|---|---|---|---|---|
| Sammamish, Washington | 1,140 | 1,022 | +12% | +6% |
| Portland, Oregon | 1,201 | 1,153 | +4% | +1% |
| San Francisco | 1,534 | 1,592 | -4% | -4% |
| Phoenix | 1,785 | 1,788 | 0% | 0% |
| Denver | 1,646 | 1,647 | 0% | 0% |
| Minneapolis | 1,340 | 1,385 | -3% | -2% |
| Miami | 1,447 | 1,552 | -7% | -4% |
| New York | 1,284 | 1,323 | -3% | -1% |

**Eight more in North America, looked at only after the model was changed.** Typical gap 4%, largest 6%.

| City | Sunledger, kWh per kW | PVWatts | Gap | Light alone |
|---|---|---|---|---|
| Vancouver | 1,074 | 1,090 | -1% | -4% |
| Spokane | 1,282 | 1,297 | -1% | -1% |
| Boston | 1,277 | 1,343 | -5% | -8% |
| Chicago | 1,261 | 1,342 | -6% | -4% |
| Houston | 1,377 | 1,428 | -4% | -4% |
| Atlanta | 1,406 | 1,421 | -1% | -3% |
| Salt Lake City | 1,603 | 1,523 | +5% | +3% |
| Los Angeles | 1,755 | 1,705 | +3% | +4% |

**Rest of the world, also looked at afterwards.** Typical gap 3%, largest 11%.

| City | Sunledger, kWh per kW | PVWatts | Gap | Light alone |
|---|---|---|---|---|
| London | 1,007 | 925 | +9% | +10% |
| Madrid | 1,523 | 1,511 | +1% | +1% |
| Berlin | 951 | 957 | -1% | 0% |
| Ile-Ife, Nigeria | 1,201 | 1,243 | -3% | -6% |
| Nairobi | 1,401 | 1,264 | +11% | +11% |
| Cape Town | 1,705 | 1,664 | +2% | +5% |
| Delhi | 1,435 | 1,442 | 0% | -4% |
| Tokyo | 1,259 | 1,307 | -4% | -3% |
| Sydney | 1,445 | 1,520 | -5% | -4% |

The first eight cities showed that cloudy places read too high. The weak-light and inverter steps were added because of that, using typical values that were not adjusted afterwards to fit these results. They moved Sammamish from 13% high to 12%. That is a small gain, and most of the gap remains.

PVWatts is a model too. Agreeing with it is not proof of being right.

It looked at first as if cloudy places read high. Seven more cities showed that this is wrong: cloudy Berlin is almost exact, and Nairobi is 11% high. PVWatts gave no answer for São Paulo.

### Sunlight by itself

"Light alone" above still depends on Sunledger's own step from flat ground to a tilted panel. `validation/ground.ts` removes that step. It asks PVWatts for a panel lying flat, which gives the sunlight on level ground in its weather files. That is compared with NASA's all-sky sunlight on level ground. Both are in kWh/m² a day, averaged over the year.

| City | NASA POWER | PVWatts | Gap in sunlight | Gap in the finished estimate |
|---|---|---|---|---|
| Nairobi | 5.82 | 5.29 | +10% | +11% |
| London | 2.94 | 2.73 | +8% | +9% |
| Sammamish, Washington | 3.42 | 3.21 | +6% | +11% |
| Cape Town | 5.56 | 5.29 | +5% | +2% |
| Los Angeles | 5.64 | 5.40 | +4% | +3% |
| Salt Lake City | 4.80 | 4.72 | +2% | +5% |
| Portland, Oregon | 3.67 | 3.62 | +2% | +4% |
| Phoenix | 5.85 | 5.80 | +1% | 0% |
| Spokane | 3.84 | 3.85 | 0% | -1% |
| Denver | 4.86 | 4.88 | -1% | 0% |
| Berlin | 2.84 | 2.85 | -1% | 0% |
| Madrid | 4.70 | 4.73 | -1% | +1% |
| New York | 3.92 | 3.96 | -1% | -3% |
| Vancouver | 3.22 | 3.29 | -2% | -1% |
| Minneapolis | 3.86 | 3.95 | -2% | -3% |
| Atlanta | 4.51 | 4.62 | -2% | -1% |
| Sydney | 4.65 | 4.77 | -2% | -5% |
| Houston | 4.65 | 4.79 | -3% | -4% |
| Tokyo | 3.89 | 4.01 | -3% | -4% |
| Delhi | 4.89 | 5.05 | -3% | 0% |
| Chicago | 3.84 | 3.97 | -3% | -6% |
| San Francisco | 4.74 | 4.92 | -4% | -4% |
| Miami | 5.01 | 5.21 | -4% | -7% |
| Ile-Ife, Nigeria | 4.58 | 4.83 | -5% | -3% |
| Boston | 3.81 | 4.07 | -6% | -5% |

The typical gap in sunlight is 3%. In Nairobi and London, most of the gap in the finished estimate is there before Sunledger's panel model starts. In Sammamish about half is.

Two limits. NASA's figures average 2001 to 2025, while PVWatts builds one typical year from a different satellite record (NSRDB). And both are estimates, so this shows where they differ, not which is right. That needs ground stations.

PVGIS, the European Commission's calculator, was offline when this was written, so it has not been compared.

## Checks against real roofs

Each accepted reading is one finished year from one fixed array. Its estimate is recomputed on GitHub with the same model, NASA's long-term record for the middle of the reading's one-degree square, and 14% losses, whatever losses the person had chosen. The result reported is the middle value of real output divided by estimate, with the range that holds the middle half. Shaded arrays are listed but left out of it.

Limits: people choose to take part, which may favour well-kept systems. One year's weather can differ from the long-term record by several percent. Nobody inspects the panels, so sizes and directions are taken on trust.

## Known gaps

**Seattle reads high.** In Sammamish, 30° facing south, Sunledger gives 1,140 kWh a year for each kW. PVWatts gives 1,022, and [Seattle City Light](https://seattle.gov/city-light/business-solutions/renewable-energy-services/solar-programs-for-businesses) says an unshaded system typically makes about 1,000. NASA's record puts about 6% more light on the panel than the one PVWatts uses. The rest of the gap has not been explained. The app prints a warning beside any estimate near Seattle.

**Another corrected mistake.** Until version 0.5, the red pin was drawn 16 pixels to the right of its place, because of a clash of style names. The figures were not affected.

**A corrected mistake.** Until version 0.4, shared readings were rounded to the nearest half degree. NASA averages sunlight over one-degree squares, so rounding could pick up the square next door. Near Sammamish that gave about 1,270 kWh for each kW instead of about 1,160, and an earlier note here blamed all of it on NASA. Readings now use the middle of the square the place is really in. This was checked in six cities, and NASA returned the same sunlight for both points each time.

No shade, mountains, snow cover, local dust, or difference between morning and afternoon cloud. "Grid emissions matched" uses the average grid, not the power stations that solar would actually displace.
