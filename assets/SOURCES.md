# Globe sources

- Natural Earth **1:50m physical land** (`ne_50m_land.geojson`), from the [Natural Earth vector repository](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_land.geojson). [Public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/).
- Local `earth-land.js` retains the original polygon coordinates, removes descriptive attributes, and packages the geometry as a script so `file://` previews work without fetching JSON. 1,421 land polygons, 60,669 coordinate positions. No country boundaries or political labels.
- D3 geographical projection: [d3-geo](https://github.com/d3/d3-geo) 3.1.1, [d3-array](https://github.com/d3/d3-array) 3.2.4 and [internmap](https://github.com/mbostock/internmap) 2.0.3. The three local browser modules total approximately 55 KB. Their license notices are included under `vendor/`.

Rendering uses orthographic spherical clipping and a 20-degree graticule. Sources are bundled locally; no runtime CDN requests. Coastlines reflect the Natural Earth dataset's scale and generalization, rather than survey-level coastal boundaries.

Version 11 pre-renders the same Natural Earth coordinates and graticule to a 4096×2048 equirectangular texture using D3's spherical clipping and Pillow rasterization. `earth-texture.png` and its data-URI script contain this derived map, not AI-generated geography. The default runtime uses a small native WebGL shader to sample that texture on an orthographic sphere. D3 and the original coordinates are loaded only for the static fallback when WebGL is unavailable.
