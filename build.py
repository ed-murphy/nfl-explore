"""Build site/data.js: every NFL team's depth chart starters by date.

Usage: uv run build.py [season]
"""

import json
import sys
from pathlib import Path

import nflreadpy as nfl
import polars as pl

OUT = Path(__file__).parent / "site" / "data.js"


def starters(depth: pl.DataFrame) -> pl.DataFrame:
    """One row per team, day and position, from the last update of each Eastern day.

    The starter is the lowest pos_rank in a slot, not pos_rank == 1: receivers are
    ranked 1, 2, 3 across their three slots.
    """
    unit = pl.col("pos_grp")
    return (
        depth.filter(unit != "Special Teams")
        .with_columns(
            pl.col("dt")
            .str.to_datetime("%Y-%m-%dT%H:%M:%SZ", time_zone="UTC")
            .dt.convert_time_zone("America/New_York")
        )
        .with_columns(pl.col("dt").dt.date().alias("day"))
        .filter(pl.col("dt") == pl.col("dt").max().over("team", "day"))
        .filter(pl.col("pos_rank") == pl.col("pos_rank").min().over("team", "day", "pos_grp", "pos_slot"))
        .with_columns(
            # "3-4" or "4-3" on defensive rows, null on offense
            unit.str.extract(r"^Base (\d-\d) D$").alias("front"),
            pl.when(pl.col("pos_abb") == "WR")
            .then(pl.format("WR{}", pl.col("pos_slot").replace({8: 3})))
            .otherwise(pl.col("pos_abb"))
            .alias("pos"),
        )
        .sort("team", "day", "pos_grp", "pos_slot")
    )


def team_record(rows: pl.DataFrame, start, end) -> dict:
    """Lineups for one team, storing a row only on days when something differs.

    rows: [day offset, front, {position: index into names, or -1 if unnamed}]
    missing: day offsets with no update
    """
    names = sorted(rows["player_name"].drop_nulls().unique())
    index = {name: i for i, name in enumerate(names)}
    lineups, seen, last = [], set(), None
    for (day,), group in rows.group_by("day", maintain_order=True):
        offset = (day - start).days
        seen.add(offset)
        front = group["front"].drop_nulls().first()
        lineup = {pos: index.get(name, -1) for pos, name in group.select("pos", "player_name").iter_rows()}
        if (front, lineup) != last:
            lineups.append([offset, front, lineup])
            last = (front, lineup)
    missing = [d for d in range((end - start).days + 1) if d not in seen]
    return {"names": names, "missing": missing, "rows": lineups}


def main() -> None:
    # roster=True rolls over in mid-March, when the new season's depth charts begin.
    season = int(sys.argv[1]) if len(sys.argv) > 1 else nfl.get_current_season(roster=True)
    rows = starters(nfl.load_depth_charts(season))
    unknown = set(rows["pos_grp"].unique()) - {"3WR 1TE", "Base 3-4 D", "Base 4-3 D"}
    if unknown:
        sys.exit(f"The site has no field layout for: {', '.join(sorted(unknown))}")

    if rows["team"].n_unique() != 32:
        sys.exit(f"Expected 32 teams, got {rows['team'].n_unique()}; leaving {OUT.name} unchanged.")

    start, end = rows["day"].min(), rows["day"].max()
    head = json.dumps({"season": season, "start": str(start), "end": str(end)})
    teams = [
        f"{json.dumps(team)}:{json.dumps(team_record(group, start, end), separators=(',', ':'))}"
        for (team,), group in rows.group_by("team", maintain_order=True)
    ]
    # One team per line keeps diffs readable.
    OUT.write_text(f"window.DEPTH = {head};\nDEPTH.teams = {{\n" + ",\n".join(teams) + "\n};\n", encoding="utf-8", newline="\n")
    print(f"{OUT}: {len(teams)} teams, {start} to {end}, {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
