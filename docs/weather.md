# Weather provider

Decision (December 2026): **[Open-Meteo](https://open-meteo.com/)** for the forecast and for looking up places by name.

## Why

| Need | Open-Meteo |
| --- | --- |
| Free tier | Free for non-commercial use: 600 calls a minute, 5,000 an hour, under 10,000 a day per IP address. Halftone makes one forecast call every 30 minutes, about 50 a day per TV. |
| Terms for a home TV app | The free API covers "private or non-profit sites or apps without subscriptions or ads" and personal home automation. Halftone has no ads or subscriptions. Data is CC BY 4.0, so the weather card credits Open-Meteo. |
| API key | None. Nothing secret ships in the `.wgt`, and nobody has to sign up for anything. |
| Accuracy in Australia | It blends the best global and regional models for each place (ECMWF IFS, GFS, ICON and others at 9–25 km). The Bureau of Meteorology's ACCESS-G feed has been paused since June 2025, so no provider without a BOM agreement can offer it. For a launcher's "what's it like out" card this is plenty. |
| What the launcher needs | Current temperature, humidity, wind, a WMO weather code and day/night flag; five days of highs, lows and codes; **sunrise and sunset** for each day (used by Follows the day and the morning edition) in one request. Place search by name from the same service. CORS is open, so the browser demo works too. |

## Alternatives considered

- **MET Norway (yr.no)**: free and keyless, but requires a custom `User-Agent` header identifying the app, which a browser page can't set.
- **OpenWeatherMap, WeatherAPI, Tomorrow.io**: need an API key. A key inside the `.wgt` is public to anyone who unzips it, and a proxy server to hide it is more to run.
- **Bureau of Meteorology's own JSON**: unofficial and not licensed for reuse.

## How Halftone uses it

- Forecast: `https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=6`
- Place search (Settings › Weather location): `https://geocoding-api.open-meteo.com/v1/search?name=…&count=5&language=en`
- The last forecast is cached on the TV, so the card shows straight away after a restart and keeps the last reading when the internet drops.
- Temperatures are fetched in °C and wind in km/h; the °F setting converts on the TV.

If Halftone ever has ads, a paid tier, or is sold, this needs an Open-Meteo API subscription instead.
