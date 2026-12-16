# AlyaVector Python Engine

High-accuracy raster → vector engine (Alight Motion 5.0 XML / SVG / JSON). Same option names as the TypeScript API.

```bash
pip install -r requirements.txt
python -m alya_engine photo.png -o out.xml --max-layers 900      # CLI (.xml / .svg / .json)
python -m alya_engine.service                                     # HTTP: POST /convert, GET /health
pytest                                                            # tests
node benchmark/build_ts.js && python benchmark/bench.py <image_folder>   # TS vs Python
```

Environment for the service: `HOST` (default `127.0.0.1`), `PORT` (`8001`), `PY_ENGINE_TOKEN` (optional shared secret, header `x-engine-token`), `PY_ENGINE_LOG=1`.

Layout: `engine.py` (segmentation + geometry) · `alight_motion.py` (XML/palette) · `api.py` (option mapping, JSON response) · `service.py` · `__main__.py`.

Not supported yet: `layerOrder`, `colors`, `denoisePasses`, `exactRegionColor` (accepted and ignored; the engine always uses true interior color and area-desc stacking). Transparent PNGs are supported (transparent areas stay empty; semi-transparent edges are composited on white).
