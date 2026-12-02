/**
 * Creates the homebrew initiative maneuvers as real DC20 maneuver items
 * (in an "Initiative Maneuvers" compendium, like the DC20 Maneuvers compendium). Drag them onto characters
 * like any other maneuver. The module recognises them by a flag, or by name.
 */
const MOD = "dc20-individual-initiative";

const ENH_TEMPLATE = {"name": "Targets", "number": 0, "preventModification": false, "description": "<p>You can target 1 additional creature within range that\u2019s also targeted by the same Attack.</p>", "hide": false, "resources": {"ap": null, "health": null, "mana": null, "stamina": 1, "grit": null, "restPoints": null, "custom": {}}, "charges": {"subtract": null, "fromOriginal": false}, "modifications": {"modifiesCoreFormula": false, "coreFormulaModification": "", "overrideTargetDefence": false, "targetDefenceType": "area", "hasAdditionalFormula": false, "additionalFormula": "", "specificFormulaKey": "", "overrideDamageType": false, "damageType": "", "addsNewFormula": false, "formula": {"formula": "", "type": "", "category": "damage", "fail": false, "failFormula": "", "each5": false, "each5Formula": "", "dontMerge": false, "overrideDefence": "", "perTarget": false}, "addsNewRollRequest": false, "rollRequest": {"category": "save", "saveKey": "", "contestedKey": "", "dcCalculation": "spell", "dc": 0, "addMasteryToDC": true, "respectSizeRules": false}, "addsAgainstStatus": false, "againstStatus": {"id": "", "supressFromChatMessage": false, "untilYourNextTurnStart": false, "untilYourNextTurnEnd": false, "untilTargetNextTurnStart": false, "untilTargetNextTurnEnd": false, "untilFirstTimeTriggered": false, "forOneMinute": false, "repeatedSave": false, "repeatedSaveKey": "phy"}, "addsEffect": null, "macros": {"preItemRoll": "", "postItemRoll": ""}, "rollLevelChange": false, "rollLevel": {"type": "adv", "value": 1}, "addsRange": false, "bonusRange": {"melee": null, "normal": null, "max": null}, "changeManaSpendLimit": 0, "changeStaminaSpendLimit": 0, "changeDuration": false, "duration": {"value": null, "type": "", "timeUnit": ""}, "actionChange": false, "actionType": ""}, "key": "2z3XO25fGSr8CoZJ", "sourceItemId": "", "sourceItemName": "", "sourceItemImg": "", "active": false, "repeatable": true, "defaultState": 0, "copyToSheetRoll": {}, "altCostMax": 0, "altCost": 0, "drmCheck": false};

const p = (t) => `<p>${t}</p>`;
const enh = (name, ap, sp, repeatable, text) => ({ name, ap, sp, repeatable, text });

export const MANEUVERS = {
  initiate: {
    name: "Initiate",
    img: "icons/svg/upgrade.svg",
    description: p("You prepare yourself for battle.") +
      p("<em><strong>Range:</strong> Self</em>") +
      p("<strong>Trigger:</strong> Whenever you roll for initiative.") +
      p("<strong>Reaction:</strong> When rolling for initiative add 1d4 a Help Die to your roll.") +
      p("<u><strong>Maneuver Enhancements</strong></u>") +
      p("<strong>Rally: (1 AP + 1 SP, Repeatable)</strong> You can target 1 additional ally within 10 spaces.") +
      p("<strong>Helpful: (1 SP, Repeatable)</strong> Increase the Help Die for this Maneuver by 1 step (1d4 -> 1d6 -> 1d8 -> 1d10 -> 1d12)") +
      p("<strong>Fast Footed: (1 SP)</strong> You take the dash action immediately when initiative is rolled. If the Rally Enhancement was used each target ally also takes the dash action."),
    enhancements: [
      enh("Rally", 1, 1, true, "You can target 1 additional ally within 10 spaces."),
      enh("Helpful", 0, 1, true, "Increase the Help Die for this Maneuver by 1 step (1d4 -> 1d6 -> 1d8 -> 1d10 -> 1d12)"),
      enh("Fast Footed", 0, 1, false, "You take the dash action immediately when initiative is rolled. If the Rally Enhancement was used each target ally also takes the dash action.")
    ]
  },
  delay: {
    name: "Delay",
    img: "icons/svg/downgrade.svg",
    description: p("You anticipate yourself for battle.") +
      p("<em><strong>Range:</strong> Self</em>") +
      p("<strong>Trigger:</strong> Whenever you roll for initiative.") +
      p("<strong>Reaction:</strong> When rolling for initiative, subtract 1d4 to your roll. Additionally you gain the benefits of a full dodge.") +
      p("<u><strong>Maneuver Enhancements</strong></u>") +
      p("<strong>Anticipater: (1 SP, Repeatable)</strong> Increase the dice by 1 step (1d4 -> 1d6 -> 1d8 -> 1d10 -> 1d12)") +
      p("<strong>Taunter: (1 AP + 1 SP, Repeatable)</strong> You can make a Taunt action with a creature you can see within range.") +
      p("<strong>Saver: (1 SP)</strong> You have advantage on Physical Saves until the start of your next turn."),
    enhancements: [
      enh("Anticipater", 0, 1, true, "Increase the dice by 1 step (1d4 -> 1d6 -> 1d8 -> 1d10 -> 1d12)"),
      enh("Taunter", 1, 1, true, "You can make a Taunt action with a creature you can see within range."),
      enh("Saver", 0, 1, false, "You have advantage on Physical Saves until the start of your next turn.")
    ]
  },
  tempo: {
    name: "Tempo Shift",
    img: "icons/svg/clockwork.svg",
    description: p("You reorient the pace of the combat.") +
      p("<em><strong>Range:</strong> Self</em>") +
      p("<strong>Trigger:</strong> At the end of a round.") +
      p("<strong>Reaction:</strong> You can either increase or decrease your initiative roll by 2.") +
      p("<u><strong>Maneuver Enhancements</strong></u>") +
      p("<strong>Rhythm: (1 SP, Repeatable)</strong> You increase the bonus for this maneuver by +1") +
      p("<strong>Intermission: (2 SP)</strong> You take the dash action immediately when the round ends. Additionally any creature in initiative that you pass by on the initiative list is treated as if you took a full disengage action."),
    enhancements: [
      enh("Rhythm", 0, 1, true, "You increase the bonus for this maneuver by +1"),
      enh("Intermission", 0, 2, false, "You take the dash action immediately when the round ends. Additionally any creature in initiative that you pass by on the initiative list is treated as if you took a full disengage action.")
    ]
  }
};

function buildItemData(key, folderId) {
  const def = MANEUVERS[key];
  const enhancements = {};
  for (const e of def.enhancements) {
    const id = foundry.utils.randomID(16);
    const data = foundry.utils.deepClone(ENH_TEMPLATE);
    data.name = e.name;
    data.description = p(e.text);
    data.resources = { ...data.resources, ap: e.ap || null, stamina: e.sp || null };
    data.repeatable = e.repeatable;
    data.key = id;
    data.sourceItemName = def.name;
    data.sourceItemImg = def.img;
    enhancements[id] = data;
  }
  return {
    name: def.name,
    type: "maneuver",
    img: def.img,
    folder: folderId,
    flags: { [MOD]: { maneuver: key } },
    system: {
      description: def.description,
      choicePointCost: 1,
      usable: true,
      isReaction: true,
      actionType: "other",
      costs: { resources: { ap: 1, stamina: 1 } },
      enhancements
    }
  };
}

const PACK_NAME = `${MOD}-maneuvers`;

async function getOrCreatePack() {
  let pack = game.packs.get(`world.${PACK_NAME}`);
  pack ??= await foundry.documents.collections.CompendiumCollection.createCompendium({
    type: "Item",
    label: "Initiative Maneuvers",
    name: PACK_NAME,
    packageType: "world"
  });
  // Keep it inside a compendium folder named after the module.
  try {
    const title = game.modules.get(MOD)?.title ?? "DC20 - Individual 5e Initiative";
    let folder = game.folders.find(f => f.type === "Compendium" && f.name === title);
    folder ??= await Folder.create({ name: title, type: "Compendium" });
    if (pack.folder?.id !== folder.id) await pack.configure({ folder: folder.id });
  } catch (e) { console.warn(`${MOD} | could not place the compendium in a folder`, e); }
  return pack;
}

/** Create any missing maneuver items in the "Initiative Maneuvers" compendium. Returns how many were created. */
export async function createManeuverItems() {
  if (!game.user.isGM) return 0;
  const pack = await getOrCreatePack();
  const docs = await pack.getDocuments();
  const existing = new Set(docs.map(i => i.getFlag(MOD, "maneuver")).filter(Boolean));
  const missing = Object.keys(MANEUVERS).filter(k => !existing.has(k));
  // Items made by earlier versions were not usable; fix them so DC20's Roll window works.
  const stale = docs.filter(d => d.getFlag(MOD, "maneuver") && d.system?.usable === false);
  if (stale.length) {
    const wl = pack.locked;
    if (wl) await pack.configure({ locked: false });
    await Item.updateDocuments(stale.map(d => ({ _id: d.id, "system.usable": true })), { pack: pack.collection });
    if (wl) await pack.configure({ locked: true });
  }
  if (!missing.length) return 0;
  const wasLocked = pack.locked;
  if (wasLocked) await pack.configure({ locked: false });
  let folder = pack.folders.find(f => f.name === "Utility");
  folder ??= await Folder.create({ name: "Utility", type: "Item", color: "#0a9a8f" }, { pack: pack.collection });
  await Item.createDocuments(missing.map(k => buildItemData(k, folder.id)), { pack: pack.collection });
  if (wasLocked) await pack.configure({ locked: true });
  return missing.length;
}
