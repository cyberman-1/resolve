# Local frontend assets

All runtime typography ships in [frontend/assets/fonts](frontend/assets/fonts/LICENSES.md). These are unmodified Latin variable subsets from Fontsource.

| Family | Package | License and notices |
| --- | --- | --- |
| Fraunces | @fontsource-variable/fraunces 5.3.2 | [SIL OFL 1.1](frontend/assets/fonts/fraunces-LICENSE.txt) |
| Geist | @fontsource-variable/geist 5.3.1 | [SIL OFL 1.1](frontend/assets/fonts/geist-LICENSE.txt) |
| Geist Mono | @fontsource-variable/geist-mono 5.3.1 | [SIL OFL 1.1](frontend/assets/fonts/geist-mono-LICENSE.txt) |

Resolve uses its own SVG marks, line drawings, interface icons and SVG noise texture. No third-party texture or browser library is shipped. Browser test tools are development dependencies only.

## Film toolchain

The film uses the same bundled OFL fonts and original paper texture. The local development install in film/node_modules supplies React (MIT), Remotion with its CLI and media packages (see their installed LICENSE.md notices), @remotion/fonts and @remotion/captions (MIT), Zod (MIT) and Mediabunny (MPL 2.0). Versions and transitive dependencies are locked in film/package-lock.json. Capture uses local Playwright (Apache 2.0). FFmpeg is a local build tool. No registry component, external font, recording or sound library is included in the picture or soundtrack.

## Server dependencies

Python installs these packages from [requirements.txt](requirements.txt). The [Docker image](Dockerfile) also installs httptools and uvloop. Each distribution includes its own license.

| Packages | License |
| --- | --- |
| FastAPI, SQLAlchemy, Pydantic, httptools | MIT |
| Uvicorn, HTTPX | BSD 3-Clause |
| python-multipart | Apache 2.0 |
| uvloop | MIT and Apache 2.0, see the installed distribution notices |

Install Ollama and model weights separately. Their terms depend on the software and model you choose.
