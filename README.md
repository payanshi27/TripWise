# TripWise — Smart Travel Planner

A simple, responsive single-page travel planning web app built with **HTML**, **CSS**, and **Vanilla JavaScript** for WebDev 101 (Class 28).

## Problem Statement
When planning a trip, travellers usually jump between separate websites for weather, currency conversion, destination comparison, and daily itineraries. TripWise combines live remote data from free public APIs with user-created trips saved locally in the browser.

## Core Features
- **Destination Search:** Search any city using Open-Meteo Geocoding with debounced input and `AbortController` request cancellation.
- **Live Weather & 7-Day Forecast:** Shows current temperature, weather condition, feels like, humidity, wind speed, rain probability, sunrise/sunset, local time, and a 7-day forecast.
- **Currency Converter:** Converts travel budgets using the Frankfurter API with full validation and swap currencies button.
- **Day-Wise Itinerary Builder:** Add, edit, and delete activities with date and category filters, automatic sorting by start time, and daily cost totals.
- **Budget Management:** Tracks total budget, total spent, remaining balance, daily average, percentage progress bar, and category-wise breakdown.
- **Saved Trips:** Save, open, rename, duplicate, and delete trips stored in `localStorage`.
- **Loading, Error & Empty States:** Clear feedback across every dynamic section with Retry buttons when API requests fail.

## Advanced Features Included
- **Debounced Search + Request Cancellation (`AbortController`)**
- **Overlapping Activity Detection** (warns inside the modal and highlights conflicting schedule cards)
- **Destination Comparison** (fetches two cities in parallel with `Promise.allSettled`)
- **Dark Mode** toggle persisted in `localStorage`
- **Budget Analytics** (progress bar + category spend pills)

## APIs Used
1. [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) — city search, coordinates, timezone, population
2. [Open-Meteo Weather API](https://open-meteo.com/en/docs) — current weather and 7-day forecast
3. [Frankfurter API](https://www.frankfurter.dev/) — live currency exchange rates

*(All three APIs are free and require no API keys.)*

## How to Run
Open `index.html` in any modern web browser (with internet access for live weather & currency APIs).

## Technical Notes
- **DOM Manipulation:** Dynamic rendering of search results, forecast cards, comparison panels, grouped itinerary cards, and saved trips using safe HTML escaping and **event delegation**.
- **Async JavaScript:** `async/await` with `fetch`, `try/catch/finally`, `Promise.all`, `Promise.allSettled`, debouncing, and `AbortController`.
- **LocalStorage:** Persists saved trips, active trip, destination details, budget, activities, and theme, with safe JSON parsing recovery for corrupted data.
- **Validation & Error Handling:** Validates currency amounts, currency pair uniqueness, activity title/date/time order/cost, and trip names, while handling API failures with Retry actions.
- **Responsive Behaviour:** Desktop sidebar collapses into a scrollable top bar on mobile; forecast cards scroll horizontally and forms stack cleanly on smaller screens.

## Known Limitations
- Weather and currency data require an active internet connection.
- Saved trips are stored per browser via `localStorage` (no backend sync or user accounts).

## Future Improvements
- Export / print itinerary as PDF or JSON
- Interactive map view for pinned activities
- Multiple destinations within a single saved trip
