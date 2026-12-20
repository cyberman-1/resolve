# Third-party notices

## Frontend

Resolve serves three local WOFF2 fonts from [Fontsource](frontend/assets/fonts/LICENSES.md). Each uses the SIL Open Font License 1.1.

- [Fraunces](frontend/assets/fonts/fraunces-LICENSE.txt) 5.3.2
- [Geist](frontend/assets/fonts/geist-LICENSE.txt) 5.3.1
- [Geist Mono](frontend/assets/fonts/geist-mono-LICENSE.txt) 5.3.1

The frontend uses native browser APIs. The checkmark, illustrations and paper textures are part of Resolve.

## Server

[Python dependencies](requirements.txt) and [Docker additions](Dockerfile) retain their own licenses.

| Packages | License |
| --- | --- |
| FastAPI, SQLAlchemy, Pydantic, httptools | MIT |
| Uvicorn, HTTPX | BSD 3-Clause |
| python-multipart | Apache 2.0 |
| uvloop | MIT and Apache 2.0 notices in the distribution |

Install Ollama and model weights separately. Check the terms of the model you use.

## Development

Tests use pytest (MIT), Playwright and Lighthouse (Apache 2.0) and axe-core (MPL 2.0).

The [film dependencies](film/package-lock.json) include React, React DOM, Zod, Remotion Fonts and Captions (MIT), Mediabunny (MPL 2.0) and TypeScript (Apache 2.0). Remotion, its CLI and its media package ship separate LICENSE.md files. The film scripts also use FFmpeg.
