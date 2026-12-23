# JustWatch UK addon

A catalogue addon for Nuvio (and Stremio) with one row: JustWatch's UK TV streaming chart for this week. GitHub Actions refreshes it daily and GitHub Pages hosts it.

## Setup

1. Put these files in a GitHub repository, on the `main` branch.
2. In Settings > Pages, set Source to "GitHub Actions".
3. In Actions, open "Refresh chart" and choose "Run workflow".
4. In Nuvio, add `https://philh0.github.io/uk-justwatch-addon/manifest.json` as an addon.

## If it stops updating

It uses JustWatch's unofficial API, which can change without notice. If a refresh fails, the last good chart stays up and the error is in the Actions log.
