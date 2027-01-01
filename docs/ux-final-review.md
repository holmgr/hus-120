# Hus 120 UX review after phases 1–4

Review of the local changes over `d75bbef`, following the [original findings](ux-review.md) and [four-phase plan](ux-plan.md). The main navigation and terminology are worth keeping. Prioritise the points where users can lose a purchase decision, miss part of a comparison or lose their place.

## Polish pass

The findings below describe the build before the polish pass. The [regression walkthrough](../tests/browser/polish.mjs) covers the seven changes, including inspector cancellation and Undo, comparison layout, zoom preservation, lighting and keyboard focus. The [budget tests](../tests/unit/budget.test.js) also cover multiple quotes affected by one shared finish. Physical-device checks and the unprompted usability session remain open.

## Fix first

### 1. A finish change silently clears a quote and buying decision

**High · Phases 2 and 4.** Place Björnen 2.0 in the living room using the second catalogue finish. Mark it **Want to buy** and enter 13,500 kr. In the Floor plan inspector, choose the first upholstery swatch. The item now shows **Undecided · 13,750 kr**. With this as the only planned purchase, the planned total drops from 13,500 kr to zero. Undo restores the quote and decision.

The catalogue warns about the reset. [Direct finish changes](../src/main.js#L874) reach [budget reconciliation](../src/planner/storage.js#L187) without that warning. Use the same calculation at both entry points. Before committing, show the affected items, previous quotes and planned total change only when saved details would be lost. Let users cancel without changing the layout or budget. Test a shared finish affecting several items as well as a harmless swatch change.

### 2. The phone comparison covers part of the layout being approved

**High · Phase 3.** At 390 × 844, open **Floor plan → My designs** and compare the **Our place** starting point. The scope, divider presets and apply buttons cover the lower edge of the plan, including parts of the office and Bedroom 3. Current and Alternative change the split but do not reveal the covered area. The action applies the whole design.

Reserve space for the [comparison controls](../src/styles/style.css#L7323) when fitting [both images](../src/styles/style.css#L1629). Keep the same scale on each side. Check all four edges with the longest action label at 320 and 390 px, including a change confined to the covered bedrooms.

## Preserve context

### 3. Opening My designs resets a zoomed phone plan

**Medium · Phases 1 and 3.** At 390 × 844, zoom in on the plan. Open **My designs**, compare a starting point, choose **Keep current**, go back and collapse the panel. The plan returns to its initial fit. The measured SVG view width changed from 18.43 to 14.15 on zoom, then back to 18.43 on return. The first reset occurs when the panel expands, before selecting a design.

The [resize observer](../src/planner/editor.js#L583) refits the working plan and [comparison](../src/ui/comparison.js#L92) also requests a fit. Preserve the working centre and zoom through temporary panel changes. Fit the comparison independently. Verify the return with a panned, off-centre view as well as a zoomed one.

### 4. Room lights changes the camera mode

**Medium · Phases 1 and 4.** In Overview, open **Lighting → Room lights**, then immediately go back. The active view is now Walk. This happens even without using **Visit** or switching a lamp. It makes it difficult to judge lighting changes from a chosen overview angle.

Keep the camera fixed while adjusting remote switches. Let **Visit** explicitly move into Walk. If a lamp feature requires Walk, restore the previous mode and framing on exit. See [opening lights](../src/main.js#L245) and [leaving lights](../src/main.js#L1613).

### 5. Keyboard navigation loses its place on return

**Medium · Phases 3 and 4.** Use Enter on a comparison in My designs. The divider correctly receives focus. Activate **Keep current** with Enter and focus falls to the document body. The Room lights back button also leaves focus on the body. The toolbar's keyboard view switches already preserve focus.

Remember the invoking card and restore focus to it after [comparison closes](../src/main.js#L1296). Return to Lighting or the room shortcut after leaving lights. Test the next Tab and Shift-Tab after cancellation, including when the original control has been rebuilt.

## Simplify next

- **Room panel hierarchy, phase 2.** At 320 × 640 the expanded living-room panel shows three rows of actions before Layout. Only the Layout heading fits above the fixed footer. At 1280 × 800 the desktop panel still repeats Open floor plan from the header and Room lights from Lighting. Try moving these two shortcuts out of the default room panel first. Keep Edit in 3D and Checks visible. Aim to expose the first layout choices without scrolling. [Room panel](../src/ui/panels.js#L394)
- **Floor plan labels, phase 1.** Measure, Dimensions and Clearance still require users to infer which operation is temporary, which edits the house and which checks a route. On phones the ruler and pencil lose their text. Labels can remain pressed while selecting furniture or checking clearance suppresses them. Use the planned names **Measure distance**, **House measurements** and **Check a route** in a labelled tools menu at narrow widths. Explain when labels are temporarily hidden. [Toolbar](../src/main.js#L659) · [Drawing conditions](../src/planner/editor.js#L243)

## Keep and verify

- **Phase 1** — The living-room and terrace sofa round trips preserved selection and framing through view changes. Editing remained explicit. Keep the three named views.
- **Phase 2** — Keep the shared item controls, furniture picker and room sections. The inspector makes it possible to find a price without entering edit mode.
- **Phase 3** — The six temporary checks, review, cancellation and one-step undo worked. The share and backup test kept private versions out of a single-design export and restored the backup in a fresh context. Keep the distinction between temporary checks and live Privacy.
- **Phase 4** — Keep the single Photo entry, the named lighting destination and the selected product's linked cost. The catalogue tests covered replacement warnings, comparison and CSV export. Saved angles rendered again after furniture changes in the living room and on the terrace.

### Evidence and limits

Inspected the standalone Chromium build at 320, 390, 768 and 1280 px. Ran [navigation](../tests/browser/navigation.mjs), [checks](../tests/browser/everyday.mjs) [catalogue](../tests/browser/catalogue.mjs) and [lighting and photos](../tests/browser/lighting-photos.mjs) on desktop and emulated touch. [Sharing](../tests/browser/sharing.mjs) uses a phone-sized no-WebGL context. Additional keyboard and touch walkthroughs covered the findings above.

This was an expert review with browser automation. It does not establish first-time discoverability, physical-device behaviour or time saved against the baseline. For a short unprompted usability session, ask someone to change a quoted sofa's colour, inspect a bedroom change without applying it, then adjust the lights and reproduce a photo. Ask what they expect to change before each action and whether they can return to their starting point.
