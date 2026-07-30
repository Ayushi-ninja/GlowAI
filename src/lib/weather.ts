import { getSupabaseAdmin } from "@/lib/supabase/admin";

export type TodayWeather = {
  temp: number;
  humidity: number;
  uv_index: number;
  aqi: number;
  condition: string;
  city: string;
  lat?: number;
  lon?: number;
  fetched_at: string;
};

const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

function cacheKey(city: string) {
  return `owm:${city.trim().toLowerCase()}`;
}

/** Fetch weather + AQI for a city (OpenWeatherMap free tier). Cached 3h in Supabase. */
export async function getTodayWeather(city: string): Promise<TodayWeather> {
  const key = cacheKey(city || "Delhi");
  const now = Date.now();

  try {
    const admin = getSupabaseAdmin();
    const { data: cached } = await admin
      .from("weather_cache")
      .select("payload, fetched_at")
      .eq("cache_key", key)
      .maybeSingle();

    if (cached?.payload && cached.fetched_at) {
      const age = now - new Date(cached.fetched_at).getTime();
      if (age < CACHE_TTL_MS) {
        return cached.payload as TodayWeather;
      }
    }
  } catch {
    /* cache optional */
  }

  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) {
    return {
      temp: 28,
      humidity: 65,
      uv_index: 6,
      aqi: 3,
      condition: "Clear",
      city: city || "Delhi",
      fetched_at: new Date().toISOString(),
    };
  }

  const weatherRes = await fetch(
    `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
      city || "Delhi"
    )}&appid=${apiKey}&units=metric`,
    { next: { revalidate: 0 } }
  );

  if (!weatherRes.ok) {
    throw new Error(`OpenWeatherMap weather failed: ${weatherRes.status}`);
  }

  const weather = await weatherRes.json();
  const lat = weather.coord?.lat;
  const lon = weather.coord?.lon;

  let aqi = 2;
  if (typeof lat === "number" && typeof lon === "number") {
    const aqiRes = await fetch(
      `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`,
      { next: { revalidate: 0 } }
    );
    if (aqiRes.ok) {
      const aqiJson = await aqiRes.json();
      aqi = Number(aqiJson.list?.[0]?.main?.aqi) || 2;
    }
  }

  const payload: TodayWeather = {
    temp: Number(weather.main?.temp) || 0,
    humidity: Number(weather.main?.humidity) || 0,
    uv_index: Number(weather.uvi) || 0,
    aqi,
    condition: String(weather.weather?.[0]?.main || "Unknown"),
    city: String(weather.name || city || "Delhi"),
    lat,
    lon,
    fetched_at: new Date().toISOString(),
  };

  try {
    const admin = getSupabaseAdmin();
    await admin.from("weather_cache").upsert(
      {
        cache_key: key,
        payload,
        fetched_at: payload.fetched_at,
      },
      { onConflict: "cache_key" }
    );
  } catch {
    /* ignore cache write */
  }

  return payload;
}
