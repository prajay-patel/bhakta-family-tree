# Third-party libraries

Unmodified copies from the npm packages, served from this site so that no
other server can run code on the pages where family details are unlocked.

| Library | Version | File | Used by |
|---|---|---|---|
| D3 | 7.8.5 | `d3.min.js` | `viewer.html` |
| Dagre | 0.8.5 | `dagre.min.js` | `viewer.html`, `map.html` |
| Leaflet | 1.9.4 | `leaflet/` | `map.html` |

To update one, run `npm pack <name>@<version>`, copy the files from its
`dist/` folder, and change the version here.
