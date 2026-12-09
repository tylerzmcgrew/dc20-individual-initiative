# DC20 - Individual 5e Initiative

**Version 1.1.2** · Foundry VTT V14 · DC20 system 0.10.7.1

A Foundry VTT module for the **DC20 RPG** system (`dc20rpg`) that changes combat initiative to individual d20 rolls per actor, similar to D&D 5e.

## Installation

In Foundry, go to **Add-on Modules → Install Module** and paste this into **Manifest URL**:

```
https://github.com/tylerzmcgrew/dc20-individual-initiative/releases/latest/download/module.json
```

Or download `dc20-individual-initiative.zip` from the [latest release](https://github.com/tylerzmcgrew/dc20-individual-initiative/releases/latest) and unzip it into a folder named `dc20-individual-initiative` inside your Foundry `Data/modules/` folder (the folder name must match, or Foundry will not update it).

Enable **DC20 - Individual 5e Initiative** in a world that uses the DC20 system.

## What it does

- Rolls initiative per combatant with `1d20 + Agility + Combat Mastery`.
- Optional setting to automatically reroll initiative for everyone at the start of each round.
- Adjusts the combat tracker to work with individual initiative.

## Homebrew initiative maneuvers

Enabled by the **Initiative Maneuvers** setting. The module creates Initiate, Delay and Tempo Shift as maneuver items (Compendium sidebar, "Initiative Maneuvers" compendium). Drag them onto a character's or NPC's maneuvers. Only creatures that have a maneuver are prompted, and you can always decline.

- **Initiate / Delay:** when initiative is rolled, a prompt lets each character or NPC you own pick Initiate (or skip with Neither / Don't use) (+1d4 Help Die) or Delay (-1d4), with the Helpful/Anticipater die steps, Rally, Fast Footed, Taunter and Saver enhancements. AP and Stamina are checked and spent.
- **Tempo Shift:** at the end of a round, choose who raises or lowers their initiative by 2 (+1 per Rhythm, optional Intermission). Not offered when initiative is rerolled each round.
- Effects like dashing, full dodge, taunting and advantage on saves are posted as a chat reminder, not applied automatically.

## Settings

| Setting | Description | Default |
| --- | --- | --- |
| Reroll Initiative Each Round | Rerolls initiative for all combatants at the start of a new round. | Off |

## Translations

All the module's text is in [`lang/en.json`](lang/en.json): settings, prompts, chat notes and messages. To translate it, copy that file (for example to `lang/de.json`), translate the text on the right of each line (keep the words in `{braces}` as they are), and open a pull request or an issue with the file. The maneuver items' own names and rules text stay in English, like the DC20 system's content, because the module recognises the enhancements by their names.

## Support

Open an issue at <https://github.com/tylerzmcgrew/dc20-individual-initiative/issues> with your Foundry version, DC20 system version, active modules and any console (F12) errors.

## Changelog

What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## AI assistance

This module was written with AI assistance (Claude, by Anthropic). The author describes what it should do, tests it in Foundry and maintains it.

## License

MIT. See [LICENSE](LICENSE).
