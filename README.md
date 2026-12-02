# Competitor Research Dashboard (Egypt)

A static web app for organising Meta Ads Library competitor research on photography, video editing,
content creation and filmmaking training in **Egypt**. It is plain HTML, CSS and JavaScript with no build step,
and it is hosted on GitHub Pages.

## What it does

- **Dashboard** with real counts only: competitors, verified records, Egyptian presence, ads, offers, breakdowns by industry, verified city, category and status, plus recently added and recently updated records.
- **Competitor cards** with search and filters (industry, service category, verified city, classification, verification status, Egyptian presence).
- **Profiles** with sections for business overview, offers (training products and services), ads gallery, 12-part ad insights, sources and verification, and private notes.
- **Ad gallery** with a large preview, screenshot upload/replace, and ad delivery in Egypt recorded separately from where the business is based.
- **Insights**: each of the 12 analysis fields is labelled *Observed fact*, *Interpretation* or *Hypothesis*. The app warns about unsupported ROAS, profit or conversion claims.
- **Compare** two or more competitors side by side. Items only one competitor has are highlighted. No ranking.
- **Research keywords**: every Arabic and English keyword links to the Ads Library with `country=EG` and all ads.
- **Data & backup**: JSON/CSV import (validated) and export, full backup including screenshots, and demo data controls.

## Egyptian-market rules built in

- *Egyptian market presence* (physically based, online-only, outside Egypt, unverified) is stored separately from each ad's *Delivered in Egypt* value.
- A competitor can only be marked **Verified** when it has a Facebook Page URL, an original Ads Library URL and a confirmed Egyptian presence.
- Businesses outside Egypt cannot be classified as competitors. They appear under **International inspiration** and are left out of the statistics.
- A city can only be marked verified when Egyptian presence is confirmed, and a confirmed presence needs written evidence.

## Data storage

Records are saved in the browser's `localStorage`, and screenshots in IndexedDB. **This storage belongs to one browser
on one device.** It does not sync between devices or people, and clearing site data erases it. Use
*Data & backup → Full backup* regularly, and import that file to move or restore your research.

All persistence goes through `js/store.js`, so a backend can replace `load()` and `persist()` later.

## Researched data (`data/competitors.json`)

The site ships with live research collected from the official Meta Ads Library (country = Egypt, ad category = All ads)
on 2 December 2026:

- `data/competitors.json` holds the competitor profiles, offers, ads (with Library IDs and links), 12-part ad analyses,
  the full keyword search log, a method statement and the known limitations.
- `data/ads/<Library ID>.jpg` holds screenshots of each recorded ad card, captured from the Ads Library.

On first visit the app loads this file into the browser. When a new research version is published, new and unchanged
records are refreshed, and records you edited locally are kept. *Data & backup → Restore published research records*
resets them.

Egyptian presence is marked **Verified** only when an ad or an independent source states an Egyptian address, city or
venue. Egyptian dialect alone is not treated as evidence. No performance (ROAS, sales, conversions) is claimed for any ad.

## Files

```
index.html          app shell
css/styles.css      styles (responsive)
js/constants.js     categories, keywords, statuses, insight fields
js/demo-data.js     labelled demo examples
js/ui.js            helpers: escaping, modals, toasts, downloads
js/images.js        IndexedDB image store + downscaling
js/csv.js           CSV parse/stringify
js/store.js         data model, validation, persistence, import/export
js/views.js         page renderers
js/forms.js         add/edit forms
js/app.js           router + events
```

## Run locally

```
python -m http.server 8080
```

Then open http://localhost:8080.
