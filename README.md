# Hus 120

[Open the planner](https://holmgr.github.io/hus-120/) · [Compare sofas](https://holmgr.github.io/hus-120/sofas.html)

Hus 120 is an interactive model of a 90 m² Swedish house. Walk through the rooms, arrange furniture, compare costs and see how daylight changes through the year. The 3D views use WebGL 2. The floor plan stays editable without it.

![Dollhouse view of the furnished house, terrace and living room options](docs/planner.jpg)

## Save a design

Choose **Save version** to keep a layout, budget, note and viewpoint in this browser. Use **My designs** to compare versions.

In **My designs → Share or back up**, choose **Share current design** for just the current design and its budget. **Back up all versions** also includes saved versions, notes and their budgets. Room copies and camera collections stay in your browser. Copies work offline and do not sync.

## Run locally

Use Node.js 24 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the printed address. Run `pnpm test` for unit tests or `pnpm build` to generate the standalone planner and sofa comparison in `dist/`. Keep both HTML files together.

## Learn more

- [User guide](docs/guide.md)
- [Model sources, measurements and assumptions](docs/model.md)
- [Development, testing and deployment](docs/development.md)

## Accuracy and rights

Verify measurements and clearances on site before ordering furniture or building.

**Permission to publish the geometry derived from sales and site drawings remains unconfirmed. Confirm it before redistributing the model.**

The [MIT license](LICENSE) covers original code. It does not grant rights to the underlying drawings or third-party assets. See the [asset credits](assets/surfaces-LICENSE.txt), [Three.js license](assets/three-LICENSE.txt) and [Manrope license](assets/manrope-LICENSE.txt).
