/** Open-Meteo returns one array per measurement, aligned with `time`. */
export type Series = Record<string, any>;

export interface WeatherPayload {
  city: string;
  timezone: string;
  utcOffsetSeconds: number;
  /** Decides the season of a solstice; missing in caches from older versions. */
  latitude?: number;
  longitude?: number;
  current: Series;
  daily: Series;
  hourly: Series;
  airQuality: Series;
  airQualityHourly: Series;
  query?: string;
  lang?: string;
  ts?: number;
}

export interface StatusPayload {
  updatedAt?: number;
  timeZone?: string;
  message?: string;
}
