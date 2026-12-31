<!--
SPDX-FileCopyrightText: Euro-Office contributors
SPDX-License-Identifier: AGPL-3.0-only
-->

# web-apps

User interface of the editors: toolbars, dialogs, side panels and the mobile apps. The document itself is drawn by [sdkjs](https://github.com/Euro-Office/sdkjs).

## Where things are

| Path | What |
|---|---|
| `apps/documenteditor`, `spreadsheeteditor`, `presentationeditor`, `pdfeditor`, `visioeditor` | One folder per editor, global names `DE`, `SSE`, `PE`, `PDFE`, `VE` |
| `apps/<editor>/main` | Desktop UI, Backbone with AMD modules |
| `apps/<editor>/mobile` | Mobile UI, React with Framework7 |
| `apps/<editor>/embed` | Embedded viewer |
| `apps/common` | Shared by all editors |
| `apps/api/documents/api.js` | API that integrations load |
| `build/` | webpack build, see its [README](build/README.md) |
| `theme/` | Branding |

## Build and run

In the [dev container](https://github.com/Euro-Office/DocumentServer/tree/main/develop), from `DocumentServer/develop`:

```sh
docker compose exec -T eo make web-apps       # full build, needed once
docker compose exec -T eo make web-apps-dev   # faster rebuild
docker compose exec -T eo make front-dev      # desktop editors from source, reload to see an edit
docker compose exec -T eo make front-prod     # back to the built editors
```

## Test

```sh
cd build
npm ci
npm run test:scripts   # build scripts
npm run test:mobile    # mobile unit tests
npm test               # desktop unit tests in headless Chrome
```

## Debug

- `make front-dev` loads every source file by its own name, so breakpoints work without source maps
- The editor runs in an iframe. Pick it in the context list of the browser console
- To find the code behind a button, search for its label in `apps/<editor>/main/locale/en.json`. The key names the view, e.g. `DE.Views.Toolbar.<key>`

## Known traps

- Builds rewrite locale files and `icons.svg` in the source tree. Don't commit that
- "Editor updated" on every open means the editor and the server have different versions. The browser console shows both
- Translations come from Weblate. Only change `en.json` in a PR
- `index.html` is the page for source files, `index.html.deploy` the one for the built editor. Most changes need both

## Contributing

- Follow the [contribution guidelines](https://github.com/Euro-Office/.github/blob/main/CONTRIBUTING.md) and the [AI Contribution Policy](https://github.com/Euro-Office/.github/blob/main/AI_POLICY.md)
- Changed upstream files keep their header and get our notice after it. New files get only the two SPDX lines
