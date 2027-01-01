# Discovery journal and Moonveil

[Play locally on seed 71403](http://127.0.0.1:5173/?world=aether-v3&type=veyra&seed=71403&hour=9.7&weather=Clear) · [Playtest notes](../../README.md#discovery-journal-and-moonveil)

## Following a connection

Press **U** and choose **Journal** beside the region name. Explore the names in **People** or return to a place in **Locations**. The world remembers which records you read first. These examples show a playthrough that began with the tickets.

<details>
<summary>Two recovered records and their connections</summary>

**Timeline** follows the order in which you recovered the records. When two discoveries shed light on one another, **Compare** opens the other entry in **Archive**.

![The ticket record with a connection to a household letter](journal-timeline.jpg)

The prints are large enough to compare the timer with the window catch.

![Nera’s contact sheet and her note in the archive](journal-print.jpg)

</details>

## Bringing something home

Return to the greenhouse and look for a flower on a sealed tin. The seeds, growing notes and decorated planter can be recovered in any order. You can grow the plant in a replica if you want to leave the original at the institute.

![Green seed tin between two pots on the greenhouse bench](seeds.jpg)

<details>
<summary>Growth stages and first bloom</summary>

These pictures show the same pot on a covered test deck. **Q** checks the plant up close. From farther away, **Collection → Moonveil** gives the current conditions and can mark the planter on the atlas.

![A small shoot taking root in the decorated planter](shoot.jpg)

![The closed bud under shelter in daylight](bud.jpg)

![The pale flower opens at night](bloom.jpg)

![A field sketch appears after the first bloom](first-bloom.jpg)

</details>

The journal check uses a set of previously recovered records. The growing check starts in a fresh browser profile and uses the hand tool, places a planter, sows the seeds and waits for growth. It then checks the bloom, reload, reset and backup.

```powershell
npm.cmd run smoke:generation -- --journal
npm.cmd run smoke:generation -- --garden
```
