// Fetches JustWatch's UK "this week" TV streaming chart and writes it as a
// static Stremio/Nuvio catalogue addon in ./site. No dependencies.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const API = "https://apis.justwatch.com/graphql"; // unofficial, may change
const COUNTRY = "GB";
const LANGUAGE = "en";
const LIMIT = 50;
const MIN_TITLES = 20; // fewer than this means something broke
const CATALOGUE_ID = "justwatch_gb_shows_week";

const QUERY = `
query UkWeeklyChart($country: Country!, $language: Language!, $filter: StreamingChartsFilter, $first: Int!) {
  streamingCharts(country: $country, filter: $filter, first: $first) {
    edges {
      streamingChartInfo { rank }
      node {
        ... on MovieOrShowOrSeason {
          content(country: $country, language: $language) {
            title
            originalReleaseYear
            posterUrl(profile: S332, format: JPG)
            externalIds { imdbId }
          }
        }
      }
    }
  }
}`;

export const manifest = {
  id: "uk.justwatch.weekly.shows",
  version: "1.0.0",
  name: "JustWatch UK",
  description: "JustWatch's UK TV streaming chart for this week, refreshed daily. Unofficial.",
  resources: ["catalog"],
  types: ["series"],
  idPrefixes: ["tt"],
  catalogs: [{ type: "series", id: CATALOGUE_ID, name: "UK TV chart this week" }],
};

export function toMetas(edges) {
  const seen = new Set();
  const skipped = [];
  const metas = [];
  const ranked = [...edges].sort(
    (a, b) => a.streamingChartInfo.rank - b.streamingChartInfo.rank);
  for (const { streamingChartInfo, node } of ranked) {
    const content = node?.content;
    const id = content?.externalIds?.imdbId;
    if (!/^tt\d+$/.test(id ?? "")) {
      skipped.push(`#${streamingChartInfo.rank} ${content?.title ?? "untitled"}`);
      continue;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    const poster = content.posterUrl;
    metas.push({
      id,
      type: "series",
      name: content.title,
      ...(poster && { poster: new URL(poster, "https://images.justwatch.com").href }),
      ...(content.originalReleaseYear && { releaseInfo: String(content.originalReleaseYear) }),
    });
  }
  return { metas, skipped };
}

export async function fetchChart() {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "uk-chart-addon/1.0" },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      operationName: "UkWeeklyChart",
      query: QUERY,
      variables: {
        country: COUNTRY,
        language: LANGUAGE,
        first: LIMIT,
        filter: { objectType: "SHOW", category: "WEEKLY_POPULARITY_SAME_CONTENT_TYPE" },
      },
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`JustWatch returned HTTP ${res.status}: ${text.slice(0, 500)}`);
  const json = JSON.parse(text);
  if (json.errors) throw new Error(`JustWatch error: ${JSON.stringify(json.errors).slice(0, 500)}`);
  return json.data.streamingCharts.edges;
}

export function writeSite(dir, metas) {
  if (metas.length < MIN_TITLES) {
    throw new Error(`Only ${metas.length} usable titles, so the existing chart was kept`);
  }
  const catalogueDir = path.join(dir, "catalog", "series");
  fs.mkdirSync(catalogueDir, { recursive: true });
  const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  write(path.join(dir, "manifest.json"), manifest);
  write(path.join(catalogueDir, `${CATALOGUE_ID}.json`), { metas });
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const { metas, skipped } = toMetas(await fetchChart());
  writeSite(path.join(path.dirname(fileURLToPath(import.meta.url)), "site"), metas);
  console.log(`Wrote ${metas.length} titles`);
  if (skipped.length) console.log(`Skipped, no IMDb id: ${skipped.join(", ")}`);
}
