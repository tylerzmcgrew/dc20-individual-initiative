# Changelog

## 1.7.2

- The Initiative Maneuvers compendium is now placed in a compendium folder named after the module ("DC20 - Individual 5e Initiative"). An existing compendium is moved into it automatically.

## 1.7.1

- Fixed Full Dodge and Saver staying on the token. They are now removed when the character's turn starts. (The duration copied from DC20 did not expire for effects created before combat began.)

## 1.7.0

- Delay now applies DC20's Full Dodge effect to the character (listed under Temporary effects, lasts until the start of your next turn).
- Saver adds a temporary effect with advantage on Physical Saves until the start of your next turn.
- Taunter opens DC20's own Taunt roll window for each Taunter, free of cost, and the window stays open so you can target the enemy token before rolling.
- Dash (Fast Footed, Intermission) and disengage are still chat reminders.

## 1.6.2

- Rally now works when the ally has already rolled initiative (the usual case). Any other combatant in the fight can be chosen. If they already rolled, the Help Die is rolled and added to their current initiative; if they have not rolled yet, it is added to their next initiative roll.

## 1.6.1

- Rally now works: after using Initiate with Rally, you choose the ally (or allies, one per Rally) and each gets the same Help Die on their initiative roll. Targeted tokens are pre-selected. Only combatants being rolled at that moment can be chosen.
- Fast Footed's dash for Rally allies is still a chat reminder.

## 1.6.0

- The maneuvers now use DC20's own Roll window (the same one as every other maneuver), with its Apply Modifications & Enhancements list and AP / Stamina cost handling. The module reads which enhancements you applied (Helpful, Anticipater, Rally, Rhythm and so on) and applies them to initiative.
- A character with both Initiate and Delay chooses one of the two (or neither).
- Tempo Shift opens the same Roll window, then asks whether to raise or lower initiative.
- Maneuver items from older versions are repaired automatically. If a character already has an older copy, it is fixed the first time it is used.

## 1.5.0

- The maneuvers now live in an **Initiative Maneuvers** compendium (Compendium sidebar, Utility folder), like DC20's own Maneuvers compendium. Open it and drag Initiate, Delay and Tempo Shift onto a character; they become normal maneuver items in that character's inventory. The compendium is created automatically the first time a GM loads the world.
- Reroll Initiative Each Round is off by default. The setting was renamed so worlds that had it switched on start from off again.

## 1.4.0

- Initiate, Delay and Tempo Shift are now real DC20 maneuver items with their enhancements. They are created in an "Initiative Maneuvers" Items folder the first time the module runs (a setting can recreate them). Drag them onto a character like any other maneuver.
- The maneuver windows now only appear for characters that actually have the maneuver, and only list the enhancements the item has.

## 1.3.0

- New homebrew initiative maneuvers, on by default (setting **Initiative Maneuvers**):
  - **Initiate** and **Delay** are offered when initiative is rolled. Initiate adds a Help Die, Delay subtracts one. Helpful / Anticipater steps the die up (d4 to d12), and the other enhancements are listed with their costs.
  - **Tempo Shift** is offered at the end of each round and changes initiative by 2, plus 1 per Rhythm. It is skipped when Reroll Initiative Each Round is on.
  - AP and Stamina are checked and spent. Effects that cannot be automated (dash, full dodge, taunt, advantage on saves, extra Rally allies, Intermission) are posted as a chat reminder.

## 1.2.0

- Initiative now respects effects that grant advantage, disadvantage or bonuses to Initiative, such as Beastborn Fast Reflexes. Advantage and disadvantage cancel by count, like DC20 (2d20 keep highest or lowest for a net of one).
- Flat or dice bonuses from effects are added to the roll. The chat message lists the effect names.
- Effects that need a confirmation popup or a macro are skipped.

## 1.1.0

- Fixed regular tokens (for example a "Purple Drake") being treated as summons and nested under another combatant. Linking is now based only on DC20's real companion data (actor type Companion with an owner in the combat). Name keywords, parentheses and token distance are no longer used.
- New setting **Companion Initiative**: only companions set to share initiative (default), all companions, or nobody.
- Initiative is now calculated from DC20's own initiative value and is always a whole number (no more 24.999 shown as 24).
- Faster: all rolls happen at once, with one database update and one chat batch per roll, and overrides are applied once.
- Rerolling each round only runs on the active GM's client.

## 1.0.0

First public release.

- Individual d20 initiative rolls per actor for the DC20 system.
- Optional automatic reroll each round.
