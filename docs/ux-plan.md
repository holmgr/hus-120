# Simplifying Hus 120

Start with one everyday task. Select the living-room sofa in Floor plan, move it, check the view from the doorway, and return to the same part of the plan. The original **Edit** button changed the view, and changing views cleared the selection. Phase 1 keeps the item selected and gives 3D editing its own action.

The [UX review](ux-review.md) records the original findings. The first fixes cover parking dimensions, keyboard focus and the sofa comparison link in downloaded copies. Phases 1–4 are implemented locally.

## What goes where

| Area | Always available | Appears when relevant |
| --- | --- | --- |
| Header | **Walk**, **Overview**, **Floor plan**, Undo, Redo and **My designs** | In Overview, show the active choice of **Cutaway**, **Whole plot** or **Exterior**. In Floor plan, label the scope **House & deck** or **Whole plot**. |
| Scene | Controls for the active view and one **More** menu for secondary actions | Walk offers named angles, **Seats** and camera settings. 3D views offer **Edit in 3D**, **Lighting** and **Photo**. Floor plan offers **Measure distance**, **House measurements** and **Check a route**. |
| Room panel | Room picker, current room, **Add furniture** and **Checks** | Room settings give way to the selected item's controls. Checks show the temporary setup, result and return action. |
| My designs | Working design, **Save version**, **Budget**, saved versions, room layouts, starting points, import and sharing | Show the affected rooms, purchase totals and saved viewpoint before applying another design. |

Use the same order and words on phones. Keep the three view names visible. Give the room panel a compact position for working on the scene and an expanded position for browsing choices. Put less frequent commands under a labelled menu before shrinking buttons or hiding their names.

## Delivery order

### 1. Keep the room and selection across views

Use **Overview** for the current Dollhouse family. Move **Edit in 3D** out of the view switcher. Floor plan already supports direct manipulation. Rename **Move furniture** to **Open floor plan** wherever it changes views. Put the active camera angle and its arrows together, with the room picker in the panel.

Preserve the selected piece, active room and each view's last framing while changing views. Show the selected item in the 3D inspector and require an explicit edit action before dragging. Fall back to the room if a replacement removes that item. Keep existing shortcuts, links, saved viewpoints and the editable plan fallback working.

**Acceptance** — Move the sofa, switch to Walk, change the angle, and return to Floor plan. The same sofa is selected at the previous zoom. Undo reverses the move. Switching views uses no undo steps. Exterior is identifiable at a glance. Repeat with the terrace and a phone-sized viewport.

### 2. Shorten the room panel and unify editing

Start with the living room. Show **Layout**, **Furniture** and **Finishes**, with the selected values in each heading. Open Layout first. Move shelf, sofa and lamp options beside their items. Keep a room furniture list for keyboard selection and small objects. Show shared choices such as whole-house flooring and the paired bedroom assignment with their full scope.

Reuse the item inspector in 2D and 3D. Put size, position, rotate, duplicate and remove in the same order. Keep gap guides in the plan and the turn handle in 3D. Use **Back to room** to clear the selection and **Finish editing** to leave 3D editing. Return to the same panel section and scroll position.

**Acceptance** — Change shelving, rotate a table and switch a finish in both views. Return to the previous controls by keyboard and touch. Repeat with the office and cycling room, then terrace dining and shade. Verify that hidden dependent options become discoverable when their prerequisites are selected.

The [keyboard smoke test](../tests/browser/smoke.mjs) covers shelf settings, list selection, movement and returning to the picker. The [navigation test](../tests/browser/navigation.mjs) covers both inspectors. The [cycling](../tests/browser/cycling.mjs) and [terrace](../tests/browser/realism.mjs) tests exercise the paired rooms and outdoor choices.

### 3. Make previews and saved designs predictable

Put all six fit tests in **Checks**, with the relevant one first in each room. Keep **Privacy** available there and from **Neighbourhood** and eligible seats. Show observer, target and result together. Use **Temporary test**, **Review changes**, **Apply layout** and **Return without applying** consistently. Keep the result and exit visible while adjusting a test.

Explain local autosave once in **My designs** and surface storage failures persistently. Open a comparison when someone selects a different design. Use **Apply room layout**, **Apply whole design** or **Apply design and viewpoint** to name the consequence. Offer **Current / Compare / Alternative** alongside the divider. Show both affected bedrooms for paired layouts.

Separate **Share current design** from **Back up all versions**. Show which budgets, versions and notes the file includes. Keep existing HTML copies importable and preserve local room layouts and camera collections.

**Acceptance** — Try a pull-out sofa, leave the test and recover the original view. Repeat, apply the change and undo it once. Compare the bike and parking alternatives. Share one design with two private versions saved, inspect the exported data for unrelated notes, then round-trip a full backup in a fresh browser.

The [checks test](../tests/browser/everyday.mjs) covers all six tests and single-step Undo. The [sharing test](../tests/browser/sharing.mjs) checks the downloaded HTML, opens a backup in a fresh browser context, shares again and simulates unavailable storage.

### 4. Consolidate shopping, lighting and photography

- **Add furniture** offers generic pieces and retail products. Keep compatible replacements and the linked cost on the selected item. Name the destination in **Replace sofa**, **Add to living room** and **Add to budget only**. Surface any quote or purchase decision that a replacement will reset.
- **Lighting** groups time and sun study, weather and wind, and room lights. Show which room a switch affects even when the camera is elsewhere.
- **Photo** groups quick download, rendering, saved angles and gallery. Put live preview quality in camera settings. Distinguish a saved camera that follows the working design from a version that restores a layout. Keep the standalone sofa comparison's A/B controls and label its reference layouts.

**Acceptance** — Add a product, find its price, compare planned costs and export a CSV. Change the evening lights, save an angle, change the furniture and render the same angle again. Check both indoor and outdoor views. The [catalogue test](../tests/browser/catalogue.mjs) checks linked prices, reset warnings, comparisons and CSV export. The [lighting and photo test](../tests/browser/lighting-photos.mjs) renders saved living room and terrace angles after adding furniture.

## How to decide whether it is simpler

Use the original build at `d75bbef` as the baseline for the sofa walkthrough. The [navigation regression test](../tests/browser/navigation.mjs) exercises the living-room and terrace sofas on desktop and with `--touch`. For each phase, repeat its tasks on desktop and a phone-sized screen, with a keyboard pass and a touch pass. Count actions, forced view changes and times the user has to find the same object or control again. Record any unexpected design changes separately. Keep the most common paths at least as short as the baseline and require zero lost selections on the sofa round trip.

Check the layouts at 320, 390, 768 and 1280 px. Test saved designs from the previous build, the standalone file and the no-WebGL fallback. Before rolling a pattern out to every room, have someone try the task without the guide and explain what will happen when they apply, save or share.
