const STORAGE_KEY = "tripwise-app-data-v1";
const THEME_KEY = "tripwise-theme";

const CURRENCIES = {
    INR: "INR — Indian Rupee",
    USD: "USD — US Dollar",
    EUR: "EUR — Euro",
    GBP: "GBP — British Pound",
    JPY: "JPY — Japanese Yen",
    AUD: "AUD — Australian Dollar",
    CAD: "CAD — Canadian Dollar",
    SGD: "SGD — Singapore Dollar",
    CHF: "CHF — Swiss Franc",
    THB: "THB — Thai Baht"
};

const COUNTRY_CURRENCY = {
    IN: "INR",
    US: "USD",
    GB: "GBP",
    JP: "JPY",
    AU: "AUD",
    CA: "CAD",
    SG: "SGD",
    CH: "CHF",
    TH: "THB",
    FR: "EUR",
    DE: "EUR",
    IT: "EUR",
    ES: "EUR",
    NL: "EUR",
    PT: "EUR",
    AT: "EUR",
    BE: "EUR",
    IE: "EUR",
    FI: "EUR",
    GR: "EUR"
};

// WMO weather codes from Open-Meteo documentation.
function getWeatherInfo(code) {
    if (code === 0) return { label: "Clear sky", icon: "☀️" };
    if (code === 1) return { label: "Mainly clear", icon: "🌤️" };
    if (code === 2) return { label: "Partly cloudy", icon: "⛅" };
    if (code === 3) return { label: "Overcast", icon: "☁️" };
    if (code === 45 || code === 48) return { label: "Fog", icon: "🌫️" };
    if (code >= 51 && code <= 57) return { label: "Drizzle", icon: "🌦️" };
    if (code >= 61 && code <= 67) return { label: "Rain", icon: "🌧️" };
    if (code >= 71 && code <= 77) return { label: "Snow", icon: "❄️" };
    if (code >= 80 && code <= 82) return { label: "Rain showers", icon: "🌦️" };
    if (code >= 85 && code <= 86) return { label: "Snow showers", icon: "🌨️" };
    if (code >= 95) return { label: "Thunderstorm", icon: "⛈️" };
    return { label: "Unknown", icon: "🌡️" };
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = String(text ?? "");
    return div.innerHTML;
}

function todayISO() {
    return new Date().toISOString().slice(0, 10);
}

function formatTime24To12(timeStr) {
    if (!timeStr || !timeStr.includes(":")) return "—";
    const [hStr, mStr] = timeStr.split(":");
    let h = Number(hStr);
    const suffix = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${mStr} ${suffix}`;
}

function formatLocalTime(timezone) {
    try {
        return new Intl.DateTimeFormat("en-IN", {
            timeZone: timezone,
            hour: "2-digit",
            minute: "2-digit",
            weekday: "short",
            day: "numeric",
            month: "short"
        }).format(new Date());
    } catch {
        return "Unavailable";
    }
}

function formatDateLabel(isoDate) {
    try {
        const [y, m, d] = isoDate.split("-").map(Number);
        return new Intl.DateTimeFormat("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        }).format(new Date(y, m - 1, d));
    } catch {
        return isoDate;
    }
}

function formatMoney(amount, currency = "INR") {
    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency,
            maximumFractionDigits: currency === "JPY" ? 0 : 2
        }).format(Number(amount) || 0);
    } catch {
        return `${Number(amount || 0).toFixed(2)} ${currency}`;
    }
}

function timeToMinutes(t) {
    if (!t || !t.includes(":")) return 0;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
}

// Application state
const state = {
    activeView: "dashboard",
    selectedDestination: null,
    lastSearchResults: [],
    currentWeather: null,
    budgetCurrency: "INR",
    budget: 50000,
    activities: [],
    savedTrips: [],
    activeTripId: null,
    editingActivityId: null,
    editingTripId: null,
    nextActivityId: 1
};

let searchController = null;
let searchDebounceTimer = null;
let toastTimer = null;
let clockInterval = null;

// DOM elements
const els = {
    themeToggle: document.querySelector("#theme-toggle"),
    headerDest: document.querySelector("#header-destination"),
    refreshBtn: document.querySelector("#refresh-btn"),
    navButtons: document.querySelectorAll(".nav-btn"),
    views: document.querySelectorAll(".view"),
    toast: document.querySelector("#toast"),

    // Dashboard search
    searchForm: document.querySelector("#search-form"),
    cityInput: document.querySelector("#city-input"),
    searchBtn: document.querySelector("#search-btn"),
    searchStatus: document.querySelector("#search-status"),
    searchResults: document.querySelector("#search-results"),
    quickPicks: document.querySelector(".quick-picks"),
    dashboardEmpty: document.querySelector("#dashboard-empty"),
    destinationDashboard: document.querySelector("#destination-dashboard"),

    // Destination banner
    destName: document.querySelector("#dest-name"),
    destMeta: document.querySelector("#dest-meta"),
    destCoords: document.querySelector("#dest-coords"),
    destLocalTime: document.querySelector("#dest-local-time"),
    destTimezone: document.querySelector("#dest-timezone"),
    saveTripShortcut: document.querySelector("#save-trip-shortcut"),

    // Weather
    weatherStatus: document.querySelector("#weather-status"),
    weatherContent: document.querySelector("#weather-content"),
    weatherRetryBtn: document.querySelector("#weather-retry-btn"),
    currentIcon: document.querySelector("#current-icon"),
    currentTemp: document.querySelector("#current-temp"),
    currentCondition: document.querySelector("#current-condition"),
    feelsLike: document.querySelector("#feels-like"),
    humidity: document.querySelector("#humidity"),
    windSpeed: document.querySelector("#wind-speed"),
    rainProb: document.querySelector("#rain-prob"),
    sunrise: document.querySelector("#sunrise"),
    sunset: document.querySelector("#sunset"),
    forecastGrid: document.querySelector("#forecast-grid"),

    // Currency
    currencyForm: document.querySelector("#currency-form"),
    currencyAmount: document.querySelector("#currency-amount"),
    currencyFrom: document.querySelector("#currency-from"),
    currencyTo: document.querySelector("#currency-to"),
    swapCurrencyBtn: document.querySelector("#swap-currency-btn"),
    convertBtn: document.querySelector("#convert-btn"),
    currencyRetryBtn: document.querySelector("#currency-retry-btn"),
    currencyError: document.querySelector("#currency-error"),
    currencyResult: document.querySelector("#currency-result"),
    convertedValue: document.querySelector("#converted-value"),
    exchangeRate: document.querySelector("#exchange-rate"),
    rateUpdated: document.querySelector("#rate-updated"),

    // Itinerary & budget
    itineraryTitle: document.querySelector("#itinerary-title"),
    itinerarySubtitle: document.querySelector("#itinerary-subtitle"),
    saveCurrentTripBtn: document.querySelector("#save-current-trip-btn"),
    addActivityBtn: document.querySelector("#add-activity-btn"),
    budgetInput: document.querySelector("#trip-budget-input"),
    budgetCurrencyLabel: document.querySelector("#budget-currency-label"),
    budgetSpent: document.querySelector("#budget-spent"),
    budgetRemaining: document.querySelector("#budget-remaining"),
    budgetDailyAvg: document.querySelector("#budget-daily-avg"),
    budgetPercent: document.querySelector("#budget-percent"),
    budgetProgressBar: document.querySelector("#budget-progress-bar"),
    categoryBreakdown: document.querySelector("#category-breakdown"),
    filterDate: document.querySelector("#filter-date"),
    filterCategory: document.querySelector("#filter-category"),
    clearFiltersBtn: document.querySelector("#clear-filters-btn"),
    activityCount: document.querySelector("#activity-count"),
    overlapWarning: document.querySelector("#overlap-warning"),
    itineraryList: document.querySelector("#itinerary-list"),
    itineraryEmpty: document.querySelector("#itinerary-empty"),

    // Compare
    compareForm: document.querySelector("#compare-form"),
    compareCityA: document.querySelector("#compare-city-a"),
    compareCityB: document.querySelector("#compare-city-b"),
    compareBtn: document.querySelector("#compare-btn"),
    compareError: document.querySelector("#compare-error"),
    compareCardA: document.querySelector("#compare-card-a"),
    compareCardB: document.querySelector("#compare-card-b"),

    // Saved Trips
    newSaveTripBtn: document.querySelector("#new-save-trip-btn"),
    tripsList: document.querySelector("#trips-list"),
    tripsEmpty: document.querySelector("#trips-empty"),

    // Activity Modal
    activityModal: document.querySelector("#activity-modal"),
    activityModalTitle: document.querySelector("#activity-modal-title"),
    closeActivityModal: document.querySelector("#close-activity-modal"),
    cancelActivityBtn: document.querySelector("#cancel-activity-btn"),
    activityForm: document.querySelector("#activity-form"),
    actTitle: document.querySelector("#act-title"),
    actDate: document.querySelector("#act-date"),
    actCategory: document.querySelector("#act-category"),
    actStart: document.querySelector("#act-start"),
    actEnd: document.querySelector("#act-end"),
    actLocation: document.querySelector("#act-location"),
    actCost: document.querySelector("#act-cost"),
    actNotes: document.querySelector("#act-notes"),
    activityError: document.querySelector("#activity-error"),
    activityOverlapNote: document.querySelector("#activity-overlap-note"),

    // Trip Modal
    tripModal: document.querySelector("#trip-modal"),
    tripModalTitle: document.querySelector("#trip-modal-title"),
    closeTripModal: document.querySelector("#close-trip-modal"),
    cancelTripBtn: document.querySelector("#cancel-trip-btn"),
    tripForm: document.querySelector("#trip-form"),
    tripNameInput: document.querySelector("#trip-name-input"),
    tripStartInput: document.querySelector("#trip-start-input"),
    tripEndInput: document.querySelector("#trip-end-input"),
    tripNotesInput: document.querySelector("#trip-notes-input"),
    tripError: document.querySelector("#trip-error")
};

// Helpers
function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        els.toast.hidden = true;
    }, 2800);
}

function setStatus(el, message, isError = false) {
    el.textContent = message;
    el.classList.toggle("error", isError);
}

function switchView(viewName) {
    state.activeView = viewName;
    els.navButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    els.views.forEach((view) => {
        view.hidden = view.id !== `view-${viewName}`;
    });
    if (viewName === "itinerary") {
        renderItinerary();
    } else if (viewName === "trips") {
        renderSavedTrips();
    }
}

// Theme
function applyTheme(theme) {
    const isDark = theme === "dark";
    document.body.classList.toggle("dark", isDark);
    els.themeToggle.textContent = isDark ? "☀️ Light" : "🌙 Dark";
    try {
        localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch {
        // Ignore storage errors.
    }
}

function initTheme() {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        applyTheme(saved === "dark" ? "dark" : "light");
    } catch {
        applyTheme("light");
    }
}

// Storage
function saveState() {
    try {
        const payload = {
            selectedDestination: state.selectedDestination,
            budget: state.budget,
            budgetCurrency: state.budgetCurrency,
            activities: state.activities,
            savedTrips: state.savedTrips,
            activeTripId: state.activeTripId,
            nextActivityId: state.nextActivityId
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
        showToast("Could not save data to LocalStorage.");
    }
}

function syncActiveTripSnapshot() {
    if (!state.activeTripId) return;
    const trip = state.savedTrips.find((t) => t.id === state.activeTripId);
    if (!trip) return;
    trip.destination = state.selectedDestination;
    trip.budget = state.budget;
    trip.activities = state.activities.map((a) => ({ ...a }));
}

function persistAll() {
    syncActiveTripSnapshot();
    saveState();
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return;

        if (parsed.selectedDestination && typeof parsed.selectedDestination.name === "string") {
            state.selectedDestination = parsed.selectedDestination;
        }
        if (Number.isFinite(Number(parsed.budget)) && Number(parsed.budget) >= 0) {
            state.budget = Number(parsed.budget);
        }
        if (typeof parsed.budgetCurrency === "string" && CURRENCIES[parsed.budgetCurrency]) {
            state.budgetCurrency = parsed.budgetCurrency;
        }
        if (Array.isArray(parsed.activities)) {
            state.activities = parsed.activities.filter((a) => a && typeof a.title === "string");
        }
        if (Array.isArray(parsed.savedTrips)) {
            state.savedTrips = parsed.savedTrips.filter((t) => t && typeof t.name === "string");
        }
        if (typeof parsed.activeTripId === "string" || parsed.activeTripId === null) {
            state.activeTripId = parsed.activeTripId;
        }
        const maxId = state.activities.reduce((max, a) => Math.max(max, Number(a.id) || 0), 0);
        state.nextActivityId = Math.max(Number(parsed.nextActivityId) || 1, maxId + 1);
    } catch {
        // Recover cleanly from corrupted LocalStorage.
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch {
            // Ignore.
        }
    }
}

// Currency Dropdown Setup
function populateCurrencySelects() {
    const options = Object.entries(CURRENCIES)
        .map(([code, label]) => `<option value="${code}">${escapeHtml(label)}</option>`)
        .join("");
    els.currencyFrom.innerHTML = options;
    els.currencyTo.innerHTML = options;
    els.currencyFrom.value = "INR";
    els.currencyTo.value = "EUR";
}

// API Calls
async function fetchCities(query, signal) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en&format=json`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error("Destination search service returned an error.");
    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
}

async function fetchWeather(lat, lon) {
    const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
        `&timezone=auto&forecast_days=7`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Weather data could not be loaded.");
    return res.json();
}

async function fetchExchangeRate(from, to) {
    const url = `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Currency conversion service failed.");
    return res.json();
}

// Destination Search (debounced + AbortController)
async function performSearch(rawQuery) {
    const query = rawQuery.trim();
    if (query.length < 2) {
        setStatus(els.searchStatus, query.length === 0 ? "" : "Type at least 2 characters to search.");
        els.searchResults.hidden = true;
        els.searchResults.innerHTML = "";
        return;
    }

    if (searchController) {
        searchController.abort();
    }
    searchController = new AbortController();

    setStatus(els.searchStatus, "Searching destinations...");
    els.searchBtn.disabled = true;

    try {
        const results = await fetchCities(query, searchController.signal);
        state.lastSearchResults = results;

        if (results.length === 0) {
            els.searchResults.hidden = true;
            els.searchResults.innerHTML = "";
            setStatus(els.searchStatus, `No destinations found for "${query}".`);
            return;
        }

        els.searchResults.innerHTML = results
            .map((city, idx) => {
                const region = city.admin1 ? `${city.admin1}, ` : "";
                const pop = city.population ? ` · Pop ${city.population.toLocaleString("en-IN")}` : "";
                return `
                    <button class="result-card" type="button" data-result-index="${idx}">
                        <strong>${escapeHtml(city.name)}</strong>
                        <span>${escapeHtml(region + (city.country || "Unknown country"))}${escapeHtml(pop)}</span>
                    </button>
                `;
            })
            .join("");

        els.searchResults.hidden = false;
        setStatus(els.searchStatus, `Found ${results.length} matching destination(s). Click one to select.`);
    } catch (err) {
        if (err.name === "AbortError") return;
        els.searchResults.hidden = true;
        setStatus(els.searchStatus, "Could not reach destination service. Please try again.", true);
    } finally {
        els.searchBtn.disabled = false;
    }
}

function updateLocalClock() {
    if (!state.selectedDestination) return;
    els.destLocalTime.textContent = formatLocalTime(state.selectedDestination.timezone);
}

function renderDestinationBanner() {
    const dest = state.selectedDestination;
    if (!dest) {
        els.dashboardEmpty.hidden = false;
        els.destinationDashboard.hidden = true;
        els.headerDest.hidden = true;
        els.refreshBtn.hidden = true;
        clearInterval(clockInterval);
        clockInterval = null;
        return;
    }

    els.dashboardEmpty.hidden = true;
    els.destinationDashboard.hidden = false;
    els.headerDest.hidden = false;
    els.refreshBtn.hidden = false;

    const label = [dest.name, dest.country].filter(Boolean).join(", ");
    els.headerDest.textContent = `📍 ${label}`;
    els.destName.textContent = dest.name;
    const regionPart = dest.admin1 ? `${dest.admin1}, ` : "";
    const popPart = dest.population ? ` · Population ${dest.population.toLocaleString("en-IN")}` : "";
    els.destMeta.textContent = `${regionPart}${dest.country || ""}${popPart}`;
    els.destCoords.textContent = `Lat ${Number(dest.latitude).toFixed(2)}, Lon ${Number(dest.longitude).toFixed(2)}`;
    els.destTimezone.textContent = dest.timezone || "Auto";

    updateLocalClock();
    clearInterval(clockInterval);
    clockInterval = setInterval(updateLocalClock, 30000);
}

async function selectDestination(city) {
    state.selectedDestination = {
        name: city.name,
        country: city.country || "",
        country_code: city.country_code || "",
        admin1: city.admin1 || "",
        latitude: city.latitude,
        longitude: city.longitude,
        timezone: city.timezone || "UTC",
        population: city.population || 0
    };

    els.searchResults.hidden = true;
    setStatus(els.searchStatus, "");
    renderDestinationBanner();

    // Auto-select destination currency when available.
    const suggested = COUNTRY_CURRENCY[city.country_code];
    if (suggested && suggested !== els.currencyFrom.value) {
        els.currencyTo.value = suggested;
    } else if (suggested && suggested === els.currencyFrom.value) {
        els.currencyTo.value = suggested === "USD" ? "EUR" : "USD";
    }

    persistAll();
    renderItineraryHeader();
    await Promise.all([loadDestinationWeather(), runCurrencyConversion({ silentOnSame: true })]);
}

async function loadDestinationWeather() {
    const dest = state.selectedDestination;
    if (!dest) return;

    els.weatherRetryBtn.hidden = true;
    els.weatherContent.hidden = true;
    els.forecastGrid.innerHTML = "";
    setStatus(els.weatherStatus, "Loading weather information...");

    try {
        const data = await fetchWeather(dest.latitude, dest.longitude);
        state.currentWeather = data;

        const current = data.current;
        const daily = data.daily;
        const info = getWeatherInfo(current.weather_code);

        els.currentIcon.textContent = info.icon;
        els.currentTemp.textContent = `${Math.round(current.temperature_2m)}°C`;
        els.currentCondition.textContent = info.label;
        els.feelsLike.textContent = `${Math.round(current.apparent_temperature)}°C`;
        els.humidity.textContent = `${current.relative_humidity_2m}%`;
        els.windSpeed.textContent = `${current.wind_speed_10m} km/h`;
        els.rainProb.textContent = `${daily.precipitation_probability_max[0] ?? 0}%`;
        els.sunrise.textContent = formatTime24To12((daily.sunrise[0] || "").split("T")[1]);
        els.sunset.textContent = formatTime24To12((daily.sunset[0] || "").split("T")[1]);

        els.forecastGrid.innerHTML = daily.time
            .map((dateStr, i) => {
                const dayInfo = getWeatherInfo(daily.weather_code[i]);
                const [y, m, d] = dateStr.split("-").map(Number);
                const dayName =
                    i === 0
                        ? "Today"
                        : new Intl.DateTimeFormat("en-IN", { weekday: "short" }).format(new Date(y, m - 1, d));
                return `
                    <article class="forecast-card">
                        <h4>${escapeHtml(dayName)}</h4>
                        <span class="forecast-emoji" aria-hidden="true">${dayInfo.icon}</span>
                        <p class="forecast-cond">${escapeHtml(dayInfo.label)}</p>
                        <p class="forecast-temp">${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</p>
                        <p class="forecast-rain">💧 ${daily.precipitation_probability_max[i] ?? 0}%</p>
                    </article>
                `;
            })
            .join("");

        setStatus(els.weatherStatus, "");
        els.weatherContent.hidden = false;
    } catch {
        setStatus(els.weatherStatus, "Weather information could not be loaded.", true);
        els.weatherRetryBtn.hidden = false;
    }
}

// Currency Converter
async function runCurrencyConversion({ silentOnSame = false } = {}) {
    const amountRaw = els.currencyAmount.value.trim();
    const amount = Number(amountRaw);
    const from = els.currencyFrom.value;
    const to = els.currencyTo.value;

    els.currencyError.textContent = "";
    els.currencyRetryBtn.hidden = true;

    if (amountRaw === "" || !Number.isFinite(amount) || amount <= 0) {
        els.currencyError.textContent = "Enter a valid amount greater than 0.";
        els.currencyResult.hidden = true;
        return;
    }
    if (!from || !to) {
        els.currencyError.textContent = "Select both source and target currencies.";
        els.currencyResult.hidden = true;
        return;
    }
    if (from === to) {
        if (!silentOnSame) {
            els.currencyError.textContent = "Source and destination currencies must be different.";
        }
        els.currencyResult.hidden = true;
        return;
    }

    els.convertBtn.disabled = true;
    els.convertBtn.textContent = "Converting...";

    try {
        const data = await fetchExchangeRate(from, to);
        const rate = data.rates?.[to];
        if (!Number.isFinite(rate)) throw new Error("Missing exchange rate.");

        const converted = amount * rate;
        els.convertedValue.textContent = `${formatMoney(amount, from)} = ${formatMoney(converted, to)}`;
        els.exchangeRate.textContent = `1 ${from} = ${rate.toFixed(4)} ${to}`;
        els.rateUpdated.textContent = `Rates updated: ${data.date || todayISO()}`;
        els.currencyResult.hidden = false;
    } catch {
        els.currencyResult.hidden = true;
        els.currencyError.textContent = "Currency conversion failed. Please try again.";
        els.currencyRetryBtn.hidden = false;
    } finally {
        els.convertBtn.disabled = false;
        els.convertBtn.textContent = "Convert";
    }
}

// Itinerary & Overlap Detection
function findOverlappingIds(activities) {
    const overlapIds = new Set();
    const byDate = {};

    for (const act of activities) {
        if (!byDate[act.date]) byDate[act.date] = [];
        byDate[act.date].push(act);
    }

    Object.values(byDate).forEach((list) => {
        const sorted = [...list].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
        for (let i = 0; i < sorted.length; i++) {
            const aStart = timeToMinutes(sorted[i].startTime);
            const aEnd = timeToMinutes(sorted[i].endTime);
            for (let j = i + 1; j < sorted.length; j++) {
                const bStart = timeToMinutes(sorted[j].startTime);
                const bEnd = timeToMinutes(sorted[j].endTime);
                if (bStart < aEnd && aStart < bEnd) {
                    overlapIds.add(sorted[i].id);
                    overlapIds.add(sorted[j].id);
                }
            }
        }
    });

    return overlapIds;
}

function checkCandidateOverlap(candidate, excludeId = null) {
    const cStart = timeToMinutes(candidate.startTime);
    const cEnd = timeToMinutes(candidate.endTime);

    return state.activities.filter((act) => {
        if (act.id === excludeId || act.date !== candidate.date) return false;
        return cStart < timeToMinutes(act.endTime) && timeToMinutes(act.startTime) < cEnd;
    });
}

function renderItineraryHeader() {
    const activeTrip = state.savedTrips.find((t) => t.id === state.activeTripId);
    if (activeTrip) {
        els.itineraryTitle.textContent = activeTrip.name;
        els.itinerarySubtitle.textContent = state.selectedDestination
            ? `${state.selectedDestination.name}, ${state.selectedDestination.country}`
            : "Day-wise itinerary and budget tracking";
    } else if (state.selectedDestination) {
        els.itineraryTitle.textContent = `${state.selectedDestination.name} Itinerary`;
        els.itinerarySubtitle.textContent = `Plan day-wise activities for ${state.selectedDestination.name}, ${state.selectedDestination.country}.`;
    } else {
        els.itineraryTitle.textContent = "Trip Itinerary & Budget";
        els.itinerarySubtitle.textContent = "Plan day-wise activities and track your spending.";
    }
}

function renderBudgetSummary() {
    const cur = state.budgetCurrency;
    els.budgetCurrencyLabel.textContent = cur;
    els.budgetInput.value = state.budget;

    const spent = state.activities.reduce((sum, a) => sum + (Number(a.cost) || 0), 0);
    const remaining = state.budget - spent;
    const uniqueDays = new Set(state.activities.map((a) => a.date)).size;
    const dailyAvg = uniqueDays > 0 ? spent / uniqueDays : 0;
    const pct = state.budget > 0 ? Math.round((spent / state.budget) * 100) : 0;

    els.budgetSpent.textContent = formatMoney(spent, cur);
    els.budgetRemaining.textContent = formatMoney(remaining, cur);
    els.budgetRemaining.classList.toggle("over-budget", remaining < 0);
    els.budgetDailyAvg.textContent = formatMoney(dailyAvg, cur);
    els.budgetPercent.textContent = `${pct}%`;

    els.budgetProgressBar.style.width = `${Math.min(pct, 100)}%`;
    els.budgetProgressBar.classList.toggle("over", spent > state.budget);

    const byCategory = {};
    state.activities.forEach((a) => {
        byCategory[a.category] = (byCategory[a.category] || 0) + (Number(a.cost) || 0);
    });

    const entries = Object.entries(byCategory);
    els.categoryBreakdown.innerHTML = entries
        .map(([cat, amt]) => `<span class="cat-pill">${escapeHtml(cat)}: ${escapeHtml(formatMoney(amt, cur))}</span>`)
        .join("");
}

function renderItinerary() {
    renderItineraryHeader();
    renderBudgetSummary();

    const dateFilter = els.filterDate.value;
    const catFilter = els.filterCategory.value;

    const filtered = state.activities.filter((act) => {
        if (dateFilter && act.date !== dateFilter) return false;
        if (catFilter !== "all" && act.category !== catFilter) return false;
        return true;
    });

    els.activityCount.textContent = `${filtered.length} of ${state.activities.length} activities`;

    const allOverlapIds = findOverlappingIds(state.activities);
    if (allOverlapIds.size > 0) {
        els.overlapWarning.hidden = false;
        els.overlapWarning.textContent = `Heads up: ${allOverlapIds.size} activity schedule(s) overlap on the same date. Highlighted in amber below.`;
    } else {
        els.overlapWarning.hidden = true;
    }

    if (filtered.length === 0) {
        els.itineraryList.innerHTML = "";
        els.itineraryEmpty.hidden = false;
        els.itineraryEmpty.innerHTML =
            state.activities.length === 0
                ? "<p>No activities yet. Click <strong>+ Add Activity</strong> to build your day-wise schedule.</p>"
                : "<p>No activities match the selected date or category filter.</p>";
        return;
    }

    els.itineraryEmpty.hidden = true;

    const grouped = {};
    filtered.forEach((act) => {
        if (!grouped[act.date]) grouped[act.date] = [];
        grouped[act.date].push(act);
    });

    const sortedDates = Object.keys(grouped).sort();

    els.itineraryList.innerHTML = sortedDates
        .map((date) => {
            const list = grouped[date].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
            const dayTotal = list.reduce((sum, a) => sum + (Number(a.cost) || 0), 0);

            const cardsHtml = list
                .map((act) => {
                    const overlapClass = allOverlapIds.has(act.id) ? " has-overlap" : "";
                    const overlapTag = allOverlapIds.has(act.id) ? `<span class="tag tag-warn">Overlap</span>` : "";
                    const locText = act.location ? ` · 📍 ${escapeHtml(act.location)}` : "";
                    const notesHtml = act.notes ? `<p class="muted small">${escapeHtml(act.notes)}</p>` : "";

                    return `
                        <article class="activity-card${overlapClass}" data-id="${act.id}">
                            <div class="activity-info">
                                <div class="activity-meta">
                                    <strong>${escapeHtml(formatTime24To12(act.startTime))} – ${escapeHtml(formatTime24To12(act.endTime))}</strong>
                                    <span class="tag">${escapeHtml(act.category)}</span>
                                    ${overlapTag}
                                </div>
                                <h4>${escapeHtml(act.title)}</h4>
                                <p class="muted small">${escapeHtml(act.category)}${locText}</p>
                                ${notesHtml}
                            </div>
                            <div class="activity-right">
                                <span class="activity-cost">${escapeHtml(formatMoney(act.cost, state.budgetCurrency))}</span>
                                <button class="btn btn-secondary btn-sm" data-action="edit-activity" type="button">Edit</button>
                                <button class="btn btn-danger btn-sm" data-action="delete-activity" type="button">Delete</button>
                            </div>
                        </article>
                    `;
                })
                .join("");

            return `
                <div class="day-group">
                    <div class="day-header">
                        <h3>${escapeHtml(formatDateLabel(date))}</h3>
                        <span class="muted small">Day Total: <strong>${escapeHtml(formatMoney(dayTotal, state.budgetCurrency))}</strong></span>
                    </div>
                    ${cardsHtml}
                </div>
            `;
        })
        .join("");
}

// Activity Modal
function openActivityModal(activity = null) {
    state.editingActivityId = activity ? activity.id : null;
    els.activityModalTitle.textContent = activity ? "Edit Activity" : "Add Activity";
    els.activityError.textContent = "";
    els.activityOverlapNote.hidden = true;

    els.actTitle.value = activity ? activity.title : "";
    els.actDate.value = activity ? activity.date : els.filterDate.value || todayISO();
    els.actCategory.value = activity ? activity.category : "Sightseeing";
    els.actStart.value = activity ? activity.startTime : "10:00";
    els.actEnd.value = activity ? activity.endTime : "12:00";
    els.actLocation.value = activity ? activity.location : "";
    els.actCost.value = activity ? activity.cost : 0;
    els.actNotes.value = activity ? activity.notes : "";

    els.activityModal.hidden = false;
    els.actTitle.focus();
}

function closeActivityModal() {
    els.activityModal.hidden = true;
    state.editingActivityId = null;
    els.activityError.textContent = "";
    els.activityOverlapNote.hidden = true;
}

function previewActivityOverlap() {
    const date = els.actDate.value;
    const startTime = els.actStart.value;
    const endTime = els.actEnd.value;
    if (!date || !startTime || !endTime || timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        els.activityOverlapNote.hidden = true;
        return;
    }

    const conflicts = checkCandidateOverlap({ date, startTime, endTime }, state.editingActivityId);
    if (conflicts.length > 0) {
        const names = conflicts.map((c) => `"${c.title}" (${formatTime24To12(c.startTime)}–${formatTime24To12(c.endTime)})`).join(", ");
        els.activityOverlapNote.textContent = `⚠️ Overlaps with ${names}. You can still save or adjust the time.`;
        els.activityOverlapNote.hidden = false;
    } else {
        els.activityOverlapNote.hidden = true;
    }
}

function handleActivitySubmit(event) {
    event.preventDefault();
    const title = els.actTitle.value.trim();
    const date = els.actDate.value;
    const category = els.actCategory.value;
    const startTime = els.actStart.value;
    const endTime = els.actEnd.value;
    const location = els.actLocation.value.trim();
    const cost = Number(els.actCost.value || 0);
    const notes = els.actNotes.value.trim();

    if (title.length < 2) {
        els.activityError.textContent = "Activity title must be at least 2 characters.";
        return;
    }
    if (!date) {
        els.activityError.textContent = "Please choose a date.";
        return;
    }
    if (!startTime || !endTime || timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        els.activityError.textContent = "End time must be after start time.";
        return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
        els.activityError.textContent = "Estimated cost cannot be negative.";
        return;
    }

    if (state.editingActivityId !== null) {
        const target = state.activities.find((a) => a.id === state.editingActivityId);
        if (target) {
            Object.assign(target, { title, date, category, startTime, endTime, location, cost, notes });
        }
        showToast("Activity updated.");
    } else {
        state.activities.push({
            id: state.nextActivityId++,
            title,
            date,
            category,
            startTime,
            endTime,
            location,
            cost,
            notes
        });
        showToast("Activity added.");
    }

    persistAll();
    closeActivityModal();
    renderItinerary();
}

// Destination Comparison
async function loadSingleComparison(query, slotEl) {
    slotEl.classList.remove("empty-slot");
    slotEl.innerHTML = `<p class="muted">Loading ${escapeHtml(query)}...</p>`;

    const cities = await fetchCities(query);
    if (cities.length === 0) {
        throw new Error(`No city found for "${query}".`);
    }
    const city = cities[0];
    const weather = await fetchWeather(city.latitude, city.longitude);
    const cur = weather.current;
    const daily = weather.daily;
    const info = getWeatherInfo(cur.weather_code);
    const avgHigh = Math.round(daily.temperature_2m_max.reduce((s, v) => s + v, 0) / daily.temperature_2m_max.length);
    const avgLow = Math.round(daily.temperature_2m_min.reduce((s, v) => s + v, 0) / daily.temperature_2m_min.length);
    const currencyCode = COUNTRY_CURRENCY[city.country_code] || "EUR";

    slotEl.innerHTML = `
        <div>
            <p class="eyebrow">${escapeHtml(city.country || "Destination")}</p>
            <h3>${escapeHtml(city.name)}</h3>
        </div>
        <div class="weather-hero">
            <span class="weather-icon" aria-hidden="true">${info.icon}</span>
            <div>
                <p class="compare-temp">${Math.round(cur.temperature_2m)}°C</p>
                <p class="muted small">${escapeHtml(info.label)}</p>
            </div>
        </div>
        <div class="compare-rows">
            <div class="compare-row"><span>Rain probability</span><strong>${daily.precipitation_probability_max[0] ?? 0}%</strong></div>
            <div class="compare-row"><span>Wind speed</span><strong>${cur.wind_speed_10m} km/h</strong></div>
            <div class="compare-row"><span>Humidity</span><strong>${cur.relative_humidity_2m}%</strong></div>
            <div class="compare-row"><span>7-day avg high / low</span><strong>${avgHigh}°C / ${avgLow}°C</strong></div>
            <div class="compare-row"><span>Timezone</span><strong>${escapeHtml(city.timezone || "Auto")}</strong></div>
            <div class="compare-row"><span>Local time</span><strong>${escapeHtml(formatLocalTime(city.timezone))}</strong></div>
            <div class="compare-row"><span>Coordinates</span><strong>${Number(city.latitude).toFixed(2)}, ${Number(city.longitude).toFixed(2)}</strong></div>
            <div class="compare-row"><span>Common currency</span><strong>${escapeHtml(currencyCode)}</strong></div>
        </div>
    `;
}

async function handleCompareSubmit(event) {
    event.preventDefault();
    const cityA = els.compareCityA.value.trim();
    const cityB = els.compareCityB.value.trim();
    els.compareError.textContent = "";

    if (cityA.length < 2 || cityB.length < 2) {
        els.compareError.textContent = "Enter two valid city names (at least 2 characters each).";
        return;
    }

    els.compareBtn.disabled = true;
    els.compareBtn.textContent = "Comparing...";

    const results = await Promise.allSettled([
        loadSingleComparison(cityA, els.compareCardA),
        loadSingleComparison(cityB, els.compareCardB)
    ]);

    if (results[0].status === "rejected") {
        els.compareCardA.innerHTML = `<p class="error-text">${escapeHtml(results[0].reason.message || "Could not load city 1.")}</p>`;
    }
    if (results[1].status === "rejected") {
        els.compareCardB.innerHTML = `<p class="error-text">${escapeHtml(results[1].reason.message || "Could not load city 2.")}</p>`;
    }

    els.compareBtn.disabled = false;
    els.compareBtn.textContent = "Compare";
}

// Saved Trips
function openTripModal(trip = null) {
    state.editingTripId = trip ? trip.id : null;
    els.tripModalTitle.textContent = trip ? "Rename / Edit Trip" : "Save Current Trip";
    els.tripError.textContent = "";

    if (trip) {
        els.tripNameInput.value = trip.name;
        els.tripStartInput.value = trip.startDate || "";
        els.tripEndInput.value = trip.endDate || "";
        els.tripNotesInput.value = trip.notes || "";
    } else {
        const defaultName = state.selectedDestination ? `${state.selectedDestination.name} Trip` : "My Trip";
        els.tripNameInput.value = defaultName;
        els.tripStartInput.value = todayISO();
        els.tripEndInput.value = "";
        els.tripNotesInput.value = "";
    }

    els.tripModal.hidden = false;
    els.tripNameInput.focus();
    els.tripNameInput.select();
}

function closeTripModal() {
    els.tripModal.hidden = true;
    state.editingTripId = null;
    els.tripError.textContent = "";
}

function handleTripSubmit(event) {
    event.preventDefault();
    const name = els.tripNameInput.value.trim();
    const startDate = els.tripStartInput.value;
    const endDate = els.tripEndInput.value;
    const notes = els.tripNotesInput.value.trim();

    if (name.length < 2 || name.length > 60) {
        els.tripError.textContent = "Trip name must be 2–60 characters.";
        return;
    }
    if (startDate && endDate && endDate < startDate) {
        els.tripError.textContent = "End date cannot be earlier than start date.";
        return;
    }

    if (state.editingTripId) {
        const trip = state.savedTrips.find((t) => t.id === state.editingTripId);
        if (trip) {
            trip.name = name;
            trip.startDate = startDate;
            trip.endDate = endDate;
            trip.notes = notes;
        }
        showToast("Trip updated.");
    } else {
        const newTrip = {
            id: `trip-${Date.now()}`,
            name,
            destination: state.selectedDestination ? { ...state.selectedDestination } : null,
            startDate,
            endDate,
            notes,
            budget: state.budget,
            activities: state.activities.map((a) => ({ ...a })),
            createdAt: new Date().toISOString()
        };
        state.savedTrips.unshift(newTrip);
        state.activeTripId = newTrip.id;
        showToast(`Saved "${name}"!`);
    }

    saveState();
    closeTripModal();
    renderItineraryHeader();
    renderSavedTrips();
}

function renderSavedTrips() {
    if (state.savedTrips.length === 0) {
        els.tripsList.innerHTML = "";
        els.tripsEmpty.hidden = false;
        return;
    }

    els.tripsEmpty.hidden = true;

    els.tripsList.innerHTML = state.savedTrips
        .map((trip) => {
            const destText = trip.destination
                ? `${trip.destination.name}, ${trip.destination.country}`
                : "No destination linked";
            const dateText = trip.startDate
                ? `${trip.startDate}${trip.endDate ? ` → ${trip.endDate}` : ""}`
                : "Dates not set";
            const spent = (trip.activities || []).reduce((s, a) => s + (Number(a.cost) || 0), 0);
            const activeBadge = trip.id === state.activeTripId ? `<span class="tag">Active</span>` : "";

            return `
                <article class="trip-card" data-trip-id="${escapeHtml(trip.id)}">
                    <div class="card-header" style="margin-bottom:0">
                        <h3>${escapeHtml(trip.name)}</h3>
                        ${activeBadge}
                    </div>
                    <p class="muted small">📍 ${escapeHtml(destText)}</p>
                    <p class="muted small">🗓️ ${escapeHtml(dateText)}</p>
                    <p class="muted small">Activities: <strong>${(trip.activities || []).length}</strong> · Spent: <strong>${escapeHtml(formatMoney(spent, state.budgetCurrency))}</strong></p>
                    ${trip.notes ? `<p class="small">${escapeHtml(trip.notes)}</p>` : ""}
                    <div class="trip-card-actions">
                        <button class="btn btn-primary btn-sm" data-action="open-trip" type="button">Open</button>
                        <button class="btn btn-secondary btn-sm" data-action="rename-trip" type="button">Rename</button>
                        <button class="btn btn-secondary btn-sm" data-action="duplicate-trip" type="button">Duplicate</button>
                        <button class="btn btn-danger btn-sm" data-action="delete-trip" type="button">Delete</button>
                    </div>
                </article>
            `;
        })
        .join("");
}

// Event Listeners
els.themeToggle.addEventListener("click", () => {
    applyTheme(document.body.classList.contains("dark") ? "light" : "dark");
});

els.navButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
});

els.searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(searchDebounceTimer);
    performSearch(els.cityInput.value);
});

els.cityInput.addEventListener("input", () => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
        performSearch(els.cityInput.value);
    }, 350);
});

// Event delegation for quick-pick chips
els.quickPicks.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-city]");
    if (!chip) return;
    els.cityInput.value = chip.dataset.city;
    performSearch(chip.dataset.city);
});

// Event delegation for destination search results
els.searchResults.addEventListener("click", (e) => {
    const card = e.target.closest("[data-result-index]");
    if (!card) return;
    const city = state.lastSearchResults[Number(card.dataset.resultIndex)];
    if (city) selectDestination(city);
});

els.refreshBtn.addEventListener("click", async () => {
    if (!state.selectedDestination) return;
    showToast("Refreshing live data...");
    await Promise.all([loadDestinationWeather(), runCurrencyConversion({ silentOnSame: true })]);
});

els.weatherRetryBtn.addEventListener("click", loadDestinationWeather);

els.currencyForm.addEventListener("submit", (e) => {
    e.preventDefault();
    runCurrencyConversion();
});

els.currencyRetryBtn.addEventListener("click", () => runCurrencyConversion());

els.swapCurrencyBtn.addEventListener("click", () => {
    const prev = els.currencyFrom.value;
    els.currencyFrom.value = els.currencyTo.value;
    els.currencyTo.value = prev;
    if (els.currencyAmount.value) runCurrencyConversion({ silentOnSame: true });
});

els.budgetInput.addEventListener("input", () => {
    const val = Number(els.budgetInput.value);
    state.budget = Number.isFinite(val) && val >= 0 ? val : 0;
    persistAll();
    renderBudgetSummary();
});

els.filterDate.addEventListener("change", renderItinerary);
els.filterCategory.addEventListener("change", renderItinerary);
els.clearFiltersBtn.addEventListener("click", () => {
    els.filterDate.value = "";
    els.filterCategory.value = "all";
    renderItinerary();
});

els.addActivityBtn.addEventListener("click", () => openActivityModal());
els.closeActivityModal.addEventListener("click", closeActivityModal);
els.cancelActivityBtn.addEventListener("click", closeActivityModal);
els.activityForm.addEventListener("submit", handleActivitySubmit);
els.actDate.addEventListener("change", previewActivityOverlap);
els.actStart.addEventListener("change", previewActivityOverlap);
els.actEnd.addEventListener("change", previewActivityOverlap);

// Event delegation for itinerary edit/delete buttons
els.itineraryList.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (!actionBtn) return;
    const card = actionBtn.closest("[data-id]");
    if (!card) return;
    const id = Number(card.dataset.id);
    const activity = state.activities.find((a) => a.id === id);
    if (!activity) return;

    if (actionBtn.dataset.action === "edit-activity") {
        openActivityModal(activity);
    } else if (actionBtn.dataset.action === "delete-activity") {
        if (!confirm(`Delete activity "${activity.title}"?`)) return;
        state.activities = state.activities.filter((a) => a.id !== id);
        persistAll();
        renderItinerary();
        showToast("Activity deleted.");
    }
});

// Compare form
els.compareForm.addEventListener("submit", handleCompareSubmit);

// Save / rename trip modal
els.saveTripShortcut.addEventListener("click", () => openTripModal());
els.saveCurrentTripBtn.addEventListener("click", () => openTripModal());
els.newSaveTripBtn.addEventListener("click", () => openTripModal());
els.closeTripModal.addEventListener("click", closeTripModal);
els.cancelTripBtn.addEventListener("click", closeTripModal);
els.tripForm.addEventListener("submit", handleTripSubmit);

// Event delegation for saved trip actions
els.tripsList.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const card = btn.closest("[data-trip-id]");
    if (!card) return;
    const trip = state.savedTrips.find((t) => t.id === card.dataset.tripId);
    if (!trip) return;

    const action = btn.dataset.action;
    if (action === "open-trip") {
        state.activeTripId = trip.id;
        state.selectedDestination = trip.destination ? { ...trip.destination } : null;
        state.budget = Number(trip.budget) || 0;
        state.activities = (trip.activities || []).map((a) => ({ ...a }));
        const maxId = state.activities.reduce((m, a) => Math.max(m, Number(a.id) || 0), 0);
        state.nextActivityId = Math.max(state.nextActivityId, maxId + 1);
        saveState();
        renderDestinationBanner();
        renderItineraryHeader();
        switchView("dashboard");
        if (state.selectedDestination) {
            await loadDestinationWeather();
        }
        showToast(`Opened "${trip.name}".`);
    } else if (action === "rename-trip") {
        openTripModal(trip);
    } else if (action === "duplicate-trip") {
        const copy = {
            ...trip,
            id: `trip-${Date.now()}`,
            name: `${trip.name} (Copy)`,
            destination: trip.destination ? { ...trip.destination } : null,
            activities: (trip.activities || []).map((a) => ({ ...a })),
            createdAt: new Date().toISOString()
        };
        state.savedTrips.unshift(copy);
        saveState();
        renderSavedTrips();
        showToast("Trip duplicated.");
    } else if (action === "delete-trip") {
        if (!confirm(`Delete saved trip "${trip.name}"?`)) return;
        state.savedTrips = state.savedTrips.filter((t) => t.id !== trip.id);
        if (state.activeTripId === trip.id) {
            state.activeTripId = null;
        }
        saveState();
        renderItineraryHeader();
        renderSavedTrips();
        showToast("Trip deleted.");
    }
});

// Close modals on Escape or backdrop click
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        if (!els.activityModal.hidden) closeActivityModal();
        if (!els.tripModal.hidden) closeTripModal();
    }
});

els.activityModal.addEventListener("click", (e) => {
    if (e.target === els.activityModal) closeActivityModal();
});

els.tripModal.addEventListener("click", (e) => {
    if (e.target === els.tripModal) closeTripModal();
});

// Initialize app
document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    populateCurrencySelects();
    loadState();
    renderDestinationBanner();
    renderItinerary();
    renderSavedTrips();

    if (state.selectedDestination) {
        loadDestinationWeather();
    }
});
