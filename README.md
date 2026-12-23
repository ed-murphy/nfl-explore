# NFL starters by date

A static site that shows any NFL team's offensive and defensive starters on any date this season, lined up on a football field. Data comes from [nflverse](https://github.com/nflverse/nflverse-data) depth charts through `nflreadpy`.

## Layout

| Path | What it is |
| --- | --- |
| `site/` | The complete website. This folder is what gets published. |
| `site/index.html` | Page and styles |
| `site/app.js` | Field alignment, team colors and controls |
| `site/data.js` | Starters for all 32 teams. Generated; don't edit by hand. |
| `build.py` | Downloads depth charts and rewrites `site/data.js` |
| `.github/workflows/` | Daily data update |

## Preview

Open `site/index.html` in a browser. No server is needed.

## Publish to Posit Connect Cloud

1. Push this repo to GitHub. It must be public on Connect Cloud's free plan.
2. In [Connect Cloud](https://connect.posit.cloud/), click **Publish** and choose **Static Document**.
3. Select the repo and branch, then set the primary file to `site/index.html`.
4. Leave automatic republish on push turned on, and give the Connect Cloud GitHub App access to the repo.

If the published page shows an empty field, `app.js` and `data.js` didn't load alongside `index.html`.

## Data updates

The **Update depth charts** GitHub Action (`.github/workflows/update-data.yml`) runs daily. It rebuilds `site/data.js` and commits it if anything changed, and that push republishes the site. To run it right away, open the repo's **Actions** tab, select the workflow and click **Run workflow**.

To update by hand, run this, then commit and push:

```sh
uv run build.py          # current season
uv run build.py 2026     # a specific season
```

The site shows one season at a time and moves to the new one in mid-March. The action may fail for a few days then, until the first new depth charts are out. The site keeps its existing data in the meantime.

## Links

Add a team, and optionally a date, to the address: `#PHI` or `#PHI-2026-10-18`.
