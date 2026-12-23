# BrickMatch

Open `index.html` in a current browser. The catalog and matching engine run locally, including from a file URL. Rebrickable photos and LEGO building instructions need a connection. No API key or server is required.

The app indexes [Rebrickable's public CSV exports](https://rebrickable.com/downloads/). It excludes books, gear and sets without an indexed parts inventory. In manual search, one inventory version must contain all requested parts and quantities. Counts include spares and the components of listed minifigures. The piece count on a set card is the catalog total and can differ from the sum of the expanded inventory. The initial featured order is curated. All sorting and filtering operate on the full matching set list.

## Match my collection

Choose **Match my collection** under the search box. Import a [sample CSV](example.csv) or your own file up to 10 MB. Use Rebrickable part numbers and color names or IDs. Headers such as `Part,Color,Quantity`, `part_num,color_id,quantity` and `Part Number,Color,Count` work. Without headers, put the three columns in that order. Commas, semicolons and tabs are supported.

Review the preview before saving. Rows for the same part and color add up. Zero quantities are ignored. The preview reports unknown part numbers and colors that will be skipped. **Manage CSV** lets you search, replace or remove your collection. Only recognized part numbers, color IDs and quantities are saved in this browser under `brickmatch-parts`. Keep the original CSV before moving browsers or clearing site data.

Only part numbers in your collection contribute to the score. If you own two red 3001 bricks and the set needs three red and one blue 3001, you match 2 of 4 (50%). All other part numbers are ignored unless you list them too. A 100% score covers the listed numbers and can still leave other pieces to find. Open a set to see shortages by color and the number of ignored pieces.

**Minimum matched pieces** counts physical pieces you can supply in the required colors. **Match above (%)** filters on the unrounded score. Enter `80` to exclude scores of 80% or less, or `0` to show all positive matches. **Filters → Set size** uses the catalog piece count. Each set appears once, using its highest-scoring inventory that meets both thresholds. Ties favor more matched pieces. **Find sets by part** returns to your manual search.

## My sets

Tap a heart or choose **Save to My sets** on a set. Open **My sets** to see the latest saves first or search by name, theme or set number. Tap the filled heart to remove a set.

The list uses the existing `brickmatch-saved` browser storage key. Before switching browsers, moving the app or clearing site data, choose **Download backup**. The JSON file contains set numbers, names, years and piece counts. **Restore backup** merges by exact set number, preserves existing entries and skips unknown sets. There is no automatic cloud sync.

## Refreshing the snapshot

Download the compressed CSVs to a temporary folder and rebuild the two static data scripts. Run this from the app folder with Python 3.9+ and Node 20+.

```sh
data=$(mktemp -d)
(cd "$data" && curl -fSL -R -O 'https://cdn.rebrickable.com/media/downloads/{sets,inventories,parts,inventory_parts,colors,themes,inventory_minifigs,elements,part_categories}.csv.gz')
python3 build_catalog.py "$data"
node --test test.cjs
```

Keep both generated scripts together. The catalog stores per-color byte lengths into the inventory stream, which is ordered by part and color. Each list holds delta-encoded inventory IDs and quantities.

DM Sans is bundled under the SIL Open Font License in `assets/dm-sans-LICENSE.txt`. LEGO is a trademark of the LEGO Group, which does not sponsor or endorse this project.
