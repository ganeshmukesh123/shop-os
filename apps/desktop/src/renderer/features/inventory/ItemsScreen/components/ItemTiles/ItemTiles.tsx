import { Button, Grid } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { TileLabel } from "./components/TileLabel";
import { ITEM_TILES_TEST_IDS as TEST_IDS, TILE_ORDER } from "./constants";
import type { IItemTilesProps } from "./types";

/**
 * The four counts above the Items list; each is also the list's filter (spec 021 FR-001, FR-002).
 * The chosen one is pressed and has a thicker edge, so it is told apart by shape and state, not
 * colour alone (design board 2).
 */
export function ItemTiles({ counts, chosenTile, onChoose }: IItemTilesProps) {
  return (
    <Grid
      data-testid={TEST_IDS.group}
      role="group"
      aria-label={uiText.itemList.tilesLabel}
      columns={{ initial: "2", md: "4" }}
      gap="3"
    >
      {TILE_ORDER.map((tile) => {
        const isChosen = tile === chosenTile;
        const countText = counts ? String(counts[tile]) : uiText.itemList.countUnknown;
        return (
          <Button
            data-testid={TEST_IDS.tileButton}
            key={tile}
            size="2"
            variant="surface"
            color={isChosen ? undefined : "gray"}
            aria-pressed={isChosen}
            className={isChosen ? "shopos-item-tile shopos-item-tile-chosen" : "shopos-item-tile"}
            onClick={() => onChoose(tile)}
          >
            <TileLabel tile={tile} isChosen={isChosen} countText={countText} />
          </Button>
        );
      })}
    </Grid>
  );
}
