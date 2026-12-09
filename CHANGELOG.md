# Changelog

## Unreleased

- All the text is now in a language file (`lang/en.json`), so the module can be translated. Nothing looks different in English.
- Needs Foundry 14 or later, as the DC20 system itself does (it said 11).

## 1.1.1

- NPC tokens can now use the Initiate, Delay and Tempo Shift maneuvers (the GM is prompted for them), not only player characters.
- You are always asked before a maneuver is used and can decline. Previously a creature with only Initiate or only Delay was forced into the Roll window. Each prompt now has a "Don't use" / "Neither" button.

## 1.1.0

- Fixed regular tokens (for example a "Purple Drake") being treated as summons and nested under another combatant. Linking now uses only DC20's real companion data (actor type Companion with an owner in the combat, set to share initiative). Name keywords, parentheses and token distance are no longer used.
- New setting **Companion Initiative**: shared only (default), all companions, or nobody.
- Initiative is calculated from DC20's own initiative value and is always a whole number.
- Effects that grant advantage, disadvantage or bonuses to Initiative (for example Beastborn Fast Reflexes) are applied to the roll.
- Faster: all rolls happen at once, with one database update and one chat batch per roll.
- Reroll Initiative Each Round is off by default and only runs on the active GM's client.
- New homebrew initiative maneuvers (setting **Initiative Maneuvers**, on by default): Initiate, Delay and Tempo Shift.
  - They are created as real maneuver items in an **Initiative Maneuvers** compendium, placed in a compendium folder named after the module. Drag them onto a character.
  - They use DC20's own Roll window, with its enhancements and AP / Stamina costs. Characters without a maneuver are never prompted.
  - Initiate adds a Help Die and Rally gives it to an ally, including one who already rolled. A character with both Initiate and Delay picks one.
  - Delay subtracts a die and adds DC20's Full Dodge effect. Saver adds advantage on Physical Saves. Taunter opens a free Taunt roll. These effects end when the character's turn starts.
  - Tempo Shift changes initiative at the end of a round (not offered when initiative is rerolled each round).
  - Dash and disengage effects are posted as chat reminders.

## 1.0.0

First public release.

- Individual d20 initiative rolls per actor for the DC20 system.
- Optional automatic reroll each round.
