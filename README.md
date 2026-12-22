# General Store App - Automation testing

Mobile UI automation for the General Store Android app (`com.androidsample.generalstore`) with Maestro.
Results go to an HTML report titled **General store Results**.

The app is tested on a real Android phone through five modules: Home form, Products, Cart, Website hand-off and
end-to-end journeys. Test data, locators and settings live in JSON files, never in the tests.

## Latest results
Full regression run on 2026-12-22 (Samsung Galaxy A70, app 1.0): **33 of 40 tests passed**. The 7 failures all come
from known bugs in the app.

| Module | Tests | Passed | Failed |
|---|---|---|---|
| Home | 11 | 9 | 2 |
| Products | 10 | 9 | 1 |
| Cart | 11 | 8 | 3 |
| Website | 3 | 2 | 1 |
| End-to-end | 5 | 5 | 0 |

- **Sample report:** [`docs/sample-report/index.html`](docs/sample-report/index.html). GitHub shows the HTML source, so
  clone the repository and open the file in a browser. Maestro logs are left out of this copy.
- **Known bugs:** 9 open bugs with steps and evidence in [`bugs/`](bugs/README.md).

## Requirements
- Maestro CLI (tested setup: 2.10.0), Java, adb
- Node.js (for the data builder and the report)
- Android device or emulator with the app installed, screen unlocked

## Setup
1. Clone the repository and open the folder:
   ```powershell
   git clone https://github.com/shadyusef/General-Store-App-Automation-testing.git
   cd General-Store-App-Automation-testing
   ```
2. Install the General Store app on the device. The APK is not included here.
3. Connect the device with USB debugging on, and check that `adb devices` lists it.
4. With more than one device connected, set `deviceId` in `config/app.json` or pass `-Device <device-serial>`.
5. Run a suite as shown in [Running](#running).

## Folder layout
| Folder | What goes there |
|---|---|
| `config/app.json` | appId, optional deviceId, timeouts, report title |
| `data/*.json` | Test data per module. `data/home.json` becomes `output.home` in flows |
| `locators/*.json` | Element ids per screen. `locators/home.json` becomes `output.loc.home` |
| `subflows/` | Reusable steps with parameters (never run on their own) |
| `flows/<module>/` | Test cases, one per file, tagged |
| `flows/config.yaml` | Which module folders are part of the suite |
| `scripts/` | `build-data.js`, `run-tests.ps1`, `generate-report.js` |
| `reports/<timestamp>/` | One folder per run: `index.html`, `junit.xml`, screenshots |
| `bugs/` | Bug reports with evidence |
| `docs/sample-report/` | Published example of the HTML report |
| `skills/maestro-app-automation/` | Claude skill to repeat this process for another app |

## How data works
Maestro's JavaScript can't read files, so `scripts/build-data.js` merges all JSON into
`.generated/testdata.js` before every run (git-ignored, don't edit). Every flow loads it through
`subflows/common/launch_app.yaml`. To change test data or a locator, edit the JSON only.

Maestro treats `text:` selectors as regular expressions, so a price like `$120.00` would never match.
`build-data.js` therefore also emits `output.<name>Regex` (e.g. `output.productsRegex`) with every string
escaped. Use the `...Regex` copy whenever a data value is used in a `text:` selector that may contain
`$ . ( ) [ ] + ? *` and similar characters.

Expected cart totals are never typed in: `subflows/cart/calc_total.js` adds up the catalogue prices
from `data/products.json` for the products a test puts in the cart.

## Running
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1                 # full suite
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Suite regression   # full regression
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Suite smoke        # smoke suite
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Suite e2e          # one module: home, products, cart, website, e2e
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Tags smoke     # smoke
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Tags home      # one module
powershell -ExecutionPolicy Bypass -File .\scripts\run-tests.ps1 -Flows flows\home\HOME-07_data_driven_shoppers.yaml  # re-run failed flows (comma-separated)
```
Open `reports/<timestamp>/index.html` afterwards.

## Tags
`smoke`, `regression`, `negative`, `data-driven`, plus one tag per module (`home`, `products`, `cart`, `website`, `e2e`, ...).

## Test cases
| ID | Title | Tags |
|---|---|---|
| HOME-01 | Home screen loads with default values | home, smoke, regression |
| HOME-02 | Empty name shows validation toast | home, smoke, regression, negative |
| HOME-03 | Valid shopper (Male) opens Products | home, smoke, regression |
| HOME-04 | Valid shopper (Female) opens Products | home, regression |
| HOME-05 | Country can be selected from the dropdown | home, regression |
| HOME-06 | Gender allows only one selection | home, regression |
| HOME-07 | Data-driven - every valid shopper opens Products | home, regression, data-driven |
| HOME-08 | Form values are kept after returning from Products | home, regression |
| HOME-09 | Name with only spaces is rejected | home, regression, negative |
| HOME-10 | Name with only numbers is rejected | home, regression, negative |
| HOME-11 | Name with only special characters is rejected | home, regression, negative |
| PROD-01 | Products screen loads | products, smoke, regression |
| PROD-02 | Catalogue names and prices match the data file | products, regression, data-driven |
| PROD-03 | Add one product | products, smoke, regression |
| PROD-04 | Add several products updates the counter | products, regression, data-driven |
| PROD-05 | Tapping an added product removes it | products, regression |
| PROD-06 | Empty cart shows a warning | products, smoke, regression, negative |
| PROD-07 | Cart opens when products are added | products, smoke, regression |
| PROD-08 | Last product in the list can be added | products, regression |
| PROD-09 | Selection is kept after visiting the Cart | products, regression |
| PROD-10 | Phone Back button returns to Home | products, regression |
| CART-01 | Cart screen loads | cart, smoke, regression |
| CART-02 | One product is listed with its price | cart, smoke, regression |
| CART-03 | Several products are listed in the order added | cart, regression, data-driven |
| CART-04 | Total amount equals the sum of the prices | cart, smoke, regression |
| CART-05 | Total amount uses the agreed format | cart, regression |
| CART-06 | Removed product is not in the Cart | cart, regression |
| CART-07 | Email opt-in checkbox can be ticked and unticked | cart, regression |
| CART-08 | Terms dialog opens on long-press and closes | cart, regression |
| CART-09 | Terms link opens on a normal tap | cart, regression, negative |
| CART-10 | Terms dialog title is correct | cart, regression |
| CART-11 | Phone Back keeps the selection on Products | cart, regression |
| WEB-01 | Purchase button opens the website screen | website, smoke, regression |
| WEB-03 | Phone Back from the website returns to the Cart | website, regression |
| WEB-04 | Website opens with the email opt-in ticked | website, regression |

WEB-02 (checkout page content) is not built yet: there is no spec for what the checkout page must show (BUG-007 stays a manual bug).

### End-to-end (`flows/e2e`, data in `data/e2e.json`)

| ID | Test | Tags |
|---|---|---|
| E2E-01 | Happy path purchase: form, 2 products, Cart items and total, email box, website | e2e, smoke, regression |
| E2E-02 | Change your mind: add 3, Cart, back, remove 1, add another, Cart items and total | e2e, regression |
| E2E-03-1..3 | Each shopper in `e2e.json -> shoppers` reaches a checked Cart (one file per shopper) | e2e, regression, data-driven |

To add a shopper to E2E-03: add it to `e2e.json -> shoppers`, then copy an `E2E-03-*` file with the next number and `SHOPPER_INDEX`.

## Adding a module
1. `locators/<screen>.json` and `data/<module>.json`
2. Subflows in `subflows/<module>/`
3. Flows in `flows/<module>/` with tags
4. Add `"<module>/*"` to `flows/config.yaml`

## Reuse this process for another app
[`skills/maestro-app-automation/SKILL.md`](skills/maestro-app-automation/SKILL.md) is a Claude skill that repeats this
process for another Android app on Windows: explore, plan, build and run one module at a time, with approvals. It holds
its own copy of the three scripts. It has not been used on a second real app yet.

## Maestro notes
- `swipe` coordinates must be literal values; Maestro reads them before data is loaded.
- `index:` counts only the elements left after the other filters (e.g. `text:`), so it can't be used to check order by text.
- On this device `longPressOn` the Terms link works only in the first test of a run, so `subflows/cart/open_terms.yaml` falls back to a press-and-hold.

## Naming rule
Flow `name:` values become folder names on Windows, so don't use `: \ / * ? " < > |` in them.

- The country list's last items (e.g. Zimbabwe) can sit half-hidden at the bottom, so `select_country.yaml` uses `visibilityPercentage: 50`.

## Report
Each run writes `reports/<timestamp>/index.html` ("General store Results") with:
- a summary by module (test ID prefix -> `config/app.json -> modules`),
- the known bugs behind the failing tests (any `bugs/BUG-*.md` that names a test in backticks, e.g. `` `CART-09 Terms link opens on a normal tap` ``),
- a warning listing failing tests with no known bug (new bugs or test problems to look at),
- every test with its error, last screenshots and Maestro log.
