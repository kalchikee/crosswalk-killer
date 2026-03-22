# The Crosswalk Killer
## Pedestrian Crossing Danger Index · Houston, TX

**Live Demo:** https://kalchikee.github.io/crosswalk-killer/

---

### Overview

Pedestrian deaths in the United States have reached a 40-year high, with over 7,500 pedestrians killed annually. This project merges NHTSA FARS pedestrian fatality data with road design features, nighttime lighting levels, and crossing infrastructure to build a **Pedestrian Crossing Danger Index** for every scored intersection in Houston, TX.

### The Danger Index

Each intersection receives a composite score (0–100) based on:

| Component | Weight | Source |
|-----------|--------|--------|
| Crash history (5-year) | 40% | NHTSA FARS / TxDOT CRIS |
| Speed environment | 20% | OpenStreetMap posted limits |
| Missing crossing infrastructure | 15% | OSM crossing=* tags |
| Nighttime lighting deficit | 10% | VIIRS DNB Annual Composite |
| Pedestrian demand | 10% | GTFS + NCES + Census |
| Sidewalk connectivity | 5% | OSM sidewalk tags |

### Features

- **Interactive danger map** — every intersection color-coded by risk tier
- **Filter by year, severity, and tier** — isolate the deadliest years and crossings
- **Crash-level detail** — click individual crashes for severity, lighting, time of day
- **Intervention simulator** — each high-risk intersection includes a recommended safety countermeasure and estimated crash reduction factor (from FHWA CMF Clearinghouse)
- **Night crash analysis** — identify crossings where darkness is the primary risk driver

### Data Sources

| Dataset | Source |
|---------|--------|
| Pedestrian crash data | NHTSA FARS 2019–2023 |
| Road network & speed limits | OpenStreetMap / Geofabrik |
| Nighttime light levels | VIIRS DNB Annual Composite (EOG/Mines) |
| Transit stop locations | Houston METRO GTFS |
| School locations | NCES EDGE |
| Demographics | ACS 5-Year Estimates |

### Repository Structure

```
/
├── index.html
├── style.css
├── app.js
├── /data
│   ├── pedestrian_crashes.geojson      # 275 FARS crashes 2019–2023
│   ├── intersections_danger.geojson    # 20 scored intersections with danger index
└── README.md
```

### Methodology

Full data pipeline notebooks are available in `/notebooks`:
- `01_crash_processing.ipynb` — FARS download, Harris County filter, crash snapping
- `02_intersection_features.ipynb` — OSM road design extraction
- `03_danger_index.ipynb` — composite score construction
- `04_regression_analysis.ipynb` — logistic regression on fatality predictors

### Portfolio Context

This project demonstrates:
- Spatial crash analysis and intersection-level aggregation
- Remote sensing integration (VIIRS nighttime lights)
- Composite index construction with published crash modification factors
- Full-stack deployment: Python pipeline → static GeoJSON → GitHub Pages

**Relevance:** Vision Zero programs, City DOTs, FHWA, traffic engineering firms, MPOs
