/**
 * Homebrew initiative maneuvers: Initiate, Delay and Tempo Shift.
 *
 * The maneuvers are normal DC20 maneuver items. They are used through DC20's own
 * Roll window (the same one every other maneuver uses), so AP / Stamina costs and
 * enhancements are handled by the system. This file reads which enhancements were
 * applied and turns them into an initiative change. Effects that cannot be
 * automated (dash, full dodge, taunt, disengage, advantage on saves, extra Rally
 * allies) are posted as a reminder in chat.
 */

const MOD = "dc20-individual-initiative";
/** Text from the language file (lang/en.json and others), with {name} filled in from data. */
const t = (k, data) => (data ? game.i18n.format(`DC20II.${k}`, data) : game.i18n.localize(`DC20II.${k}`));
const DIE = [4, 6, 8, 10, 12];
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const int = (v, max = 99) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

export const dieFor = steps => DIE[Math.min(int(steps), DIE.length - 1)];

const NAMES = { initiate: "initiate", delay: "delay", tempo: "tempo shift" };

/** The character's maneuver item of this kind (flagged, or matched by name), or null. */
function findManeuver(actor, key) {
  return actor.items?.find(i => i.type === "maneuver" &&
    (i.getFlag(MOD, "maneuver") === key || i.name.trim().toLowerCase() === NAMES[key])) ?? null;
}

function eligible(c, keys) {
  const a = c.actor;
  if (!["character", "npc"].includes(a?.type) || !a.isOwner) return false; // players' characters and NPCs
  return keys.some(k => findManeuver(a, k));
}

async function chatNote(actor, title, lines) {
  if (!lines.length) return;
  await ChatMessage.implementation.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<strong>${esc(title)}</strong><ul>${lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>`
  });
}

/**
 * Open DC20's own Roll window for a maneuver item. Resolves with the enhancements
 * that were applied (name -> number), or null if the maneuver was not used.
 */
async function useManeuver(item) {
  if (!item.system.usable) await item.update({ "system.usable": true });
  let used = null;
  const original = item.callMacro?.bind(item);
  if (original) {
    item.callMacro = async function (trigger, ...rest) {
      if (trigger === "postItemRoll") {
        used = {};
        const active = item.enhancements?.active;
        for (const enh of (active?.values?.() ?? [])) used[String(enh.name).trim().toLowerCase()] = Math.max(1, Number(enh.number) || 1);
      }
      return original(trigger, ...rest);
    };
  }
  try {
    await item.roll();
  } finally {
    if (original) delete item.callMacro; // restore the prototype method
  }
  return used;
}

const FULL_DODGE_UUID = "Compendium.dc20rpg.system-items.Item.fvJRQv7oI9Pgoudk";
const TAUNT_UUID = "Compendium.dc20rpg.system-items.Item.mvAPxXcDZlQzjamb";

/**
 * Put a temporary effect on the actor (shows under Temporary on the sheet).
 * Uses DC20's own Full Dodge effect as the template so the data format matches the system.
 */
async function addTempEffect(actor, origin, { name, description, img, changes }) {
  const base = (await fromUuid(FULL_DODGE_UUID))?.effects?.contents?.[0]?.toObject();
  if (!base) throw new Error("DC20 Full Dodge template not found");
  delete base._id;
  delete base._stats;
  base.name = name;
  base.description = description;
  if (img) base.img = img;
  base.origin = origin?.uuid ?? base.origin;
  base.disabled = false;
  delete base.duration; // removed by this module at the start of your turn instead
  base.flags = { ...(base.flags ?? {}), [MOD]: { untilTurnStart: true } };
  base.system = { ...base.system, changes };
  return actor.createEmbeddedDocuments("ActiveEffect", [base]);
}

const drm = (key, value) => ({ key, type: "add", value, phase: "initial", priority: 0, useCustom: false });

/** DC20 Full Dodge: DisADV on all Attacks and Grapples against you until the start of your next turn. */
async function applyFullDodge(actor, origin) {
  const full = (await fromUuid(FULL_DODGE_UUID))?.effects?.contents?.[0];
  if (!full) throw new Error("DC20 Full Dodge not found");
  const data = full.toObject();
  delete data._id; delete data._stats;
  data.origin = origin?.uuid ?? data.origin;
  data.name = t("Effects.DodgeName");
  data.disabled = false;
  delete data.duration; // removed by this module at the start of your turn instead
  data.flags = { ...(data.flags ?? {}), [MOD]: { untilTurnStart: true } };
  return actor.createEmbeddedDocuments("ActiveEffect", [data]);
}

/** Advantage on Physical Saves until the start of your next turn. */
async function applySaver(actor, origin) {
  const adv = '"value": 1, "type": "adv", "label": "Saver"';
  return addTempEffect(actor, origin, {
    name: t("Effects.SaverName"),
    description: `<p>${t("Effects.SaverText")}</p>`,
    changes: [drm("system.dynamicRollModifier.onYou.saves.mig", adv), drm("system.dynamicRollModifier.onYou.saves.agi", adv)]
  });
}

/**
 * A free Taunt action (the Taunter enhancement). Opens DC20's own Taunt roll window;
 * the window stays open so you can click the enemy token to target it, then Roll.
 */
async function freeTaunt(actor) {
  const src = await fromUuid(TAUNT_UUID);
  if (!src) throw new Error("DC20 Taunt action not found");
  const data = src.toObject();
  delete data._id;
  foundry.utils.setProperty(data, "system.rollMenu.free", true); // the enhancement already paid for it
  const item = new Item.implementation(data, { parent: actor });
  ui.notifications.info(t("Taunt.Target"));
  await item.roll();
}

/** Ask the player to pick one of several choices. Returns the key, or null. */
async function choose(title, content, choices, skipLabel = t("Choose.Neither")) {
  try {
    return await foundry.applications.api.DialogV2.wait({
      window: { title },
      content: `<p>${content}</p>`,
      rejectClose: false,
      buttons: [
        ...choices.map((c, i) => ({ action: c.key, label: c.label, default: i === 0, callback: () => c.key })),
        { action: "none", label: skipLabel, callback: () => null }
      ]
    }) ?? null;
  } catch (e) { return null; }
}

/**
 * Let the player pick up to `max` allies (combatants rolling now) for Rally.
 * Current targets are pre-selected. Returns an array of combatants.
 */
async function pickAllies(self, pool, max) {
  const targeted = new Set([...game.user.targets].map(t => t.document?.id));
  const rows = pool.map(c => `<label style="display:flex;gap:6px;align-items:center;margin:2px 0">
      <input type="checkbox" name="ally" value="${esc(c.id)}" ${c.token && targeted.has(c.token.id) ? "checked" : ""}> ${esc(c.name)}</label>`).join("");
  for (;;) {
    let ids;
    try {
      ids = await foundry.applications.api.DialogV2.wait({
        window: { title: t("Rally.Title") },
        content: `<p>${t(max > 1 ? "Rally.ChooseMany" : "Rally.ChooseOne", { name: esc(self.name), max })}</p><form>${rows}</form>`,
        rejectClose: false,
        buttons: [
          { action: "ok", label: t("Rally.Confirm"), default: true, callback: (ev, btn) => [...btn.form.querySelectorAll("input[name=ally]:checked")].map(i => i.value) },
          { action: "skip", label: t("Rally.NoAllies"), callback: () => [] }
        ]
      });
    } catch (e) { ids = []; }
    ids = ids ?? [];
    if (ids.length > max) { ui.notifications.warn(t(max > 1 ? "Rally.TooManyMany" : "Rally.TooManyOne", { max })); continue; }
    return ids.map(id => pool.find(c => c.id === id)).filter(Boolean);
  }
}

/* -------------------------------------------- */
/*  Initiate / Delay (when rolling initiative)   */
/* -------------------------------------------- */

/**
 * Let each eligible character use Initiate or Delay (one of the two) through the
 * maneuver's own Roll window.
 * @returns {Promise<Map<string,{bonus:string,label:string}>>} keyed by combatant id
 */
export async function promptInitiativeManeuvers(combatants) {
  const result = new Map();
  if (!game.settings.get(MOD, "maneuvers")) return result;
  const add = (id, bonus, label) => {
    const prev = result.get(id);
    result.set(id, prev ? { bonus: prev.bonus + bonus, label: `${prev.label}, ${label}` } : { bonus, label });
  };

  for (const c of combatants.filter(c => eligible(c, ["initiate", "delay"]))) {
    const ini = findManeuver(c.actor, "initiate"), del = findManeuver(c.actor, "delay");
    let key;
    if (ini && del) {
      key = await choose(t("Choose.Title"), t("Choose.Both", { name: esc(c.name) }), [
        { key: "initiate", label: t("Choose.Initiate") },
        { key: "delay", label: t("Choose.Delay") }
      ], t("Choose.Neither"));
    } else {
      const only = ini ?? del;
      key = await choose(t("Choose.Title"), t("Choose.One", { name: esc(c.name), item: esc(only.name) }), [
        ini ? { key: "initiate", label: t("Choose.Use", { item: esc(ini.name) }) } : { key: "delay", label: t("Choose.Use", { item: esc(del.name) }) }
      ], t("Choose.DontUse"));
    }
    if (!key) continue; // declined

    const item = key === "initiate" ? ini : del;
    const used = await useManeuver(item);
    if (!used) continue; // window closed without using it

    const steps = int(used[key === "initiate" ? "helpful" : "anticipater"], 4);
    const die = dieFor(steps);
    const notes = [];
    if (key === "initiate") {
      const rally = int(used["rally"]);
      if (rally) {
        const batch = new Set(combatants.map(o => o.id));
        const pool = [...(c.parent?.combatants ?? combatants)].filter(o => o.id !== c.id && o.actor);
        const allies = pool.length ? await pickAllies(c, pool, rally) : [];
        for (const a of allies) {
          const label = t("Rally.Label", { item: item.name, from: c.name, die });
          if (batch.has(a.id)) {
            add(a.id, ` + 1d${die}`, label);
            notes.push(t("Rally.AddsNow", { name: a.name, die }));
          } else if (Number.isFinite(a.initiative)) {
            // Already rolled: roll the Help Die now and add it to their current initiative.
            const r = await new Roll(`1d${die}`).evaluate();
            await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor: a.actor }), flavor: t("Rally.Flavor", { name: a.name, from: c.name }) });
            await a.update({ initiative: a.initiative + r.total });
            notes.push(t("Rally.Added", { name: a.name, total: r.total, die }));
          } else {
            // Has not rolled yet: keep the die for their next initiative roll.
            await a.setFlag(MOD, "rally", { die, from: c.name });
            notes.push(t("Rally.Later", { name: a.name, die }));
          }
        }
        if (!allies.length) notes.push(t("Rally.None"));
      }
      if (used["fast footed"]) notes.push(t(rally ? "Notes.FastFootedRally" : "Notes.FastFooted"));
    } else {
      try { await applyFullDodge(c.actor, item); notes.push(t("Notes.Dodge")); }
      catch (e) { console.warn(MOD, e); notes.push(t("Notes.DodgeManual")); }
      if (used["saver"]) {
        try { await applySaver(c.actor, item); notes.push(t("Notes.Saver")); }
        catch (e) { console.warn(MOD, e); notes.push(t("Notes.SaverManual")); }
      }
      const taunt = int(used["taunter"]);
      for (let n = 0; n < taunt; n++) {
        try { await freeTaunt(c.actor); notes.push(t("Taunt.Made", { n: n + 1 })); }
        catch (e) { console.warn(MOD, e); notes.push(t("Taunt.Manual")); }
      }
    }
    add(c.id, ` ${key === "initiate" ? "+" : "-"} 1d${die}`, `${item.name} 1d${die}`);
    await chatNote(c.actor, t("Notes.Adds", { name: c.name, item: item.name, sign: key === "initiate" ? "+" : "-", die }), notes);
  }
  return result;
}

/* -------------------------------------------- */
/*  Tempo Shift (end of round)                   */
/* -------------------------------------------- */

/** Let each character with Tempo Shift use it. @returns {Promise<Array<{combatant, shift}>>} */
export async function promptTempoShift(combat) {
  if (!game.settings.get(MOD, "maneuvers")) return [];
  const out = [];
  for (const c of combat.combatants.filter(c => eligible(c, ["tempo"]))) {
    const item = findManeuver(c.actor, "tempo");
    const use = await choose(t("Tempo.Title"), t("Tempo.Ask", { name: esc(c.name), item: esc(item.name), init: esc(c.initiative ?? "-") }), [
      { key: "yes", label: t("Tempo.Use") }
    ], t("Choose.DontUse"));
    if (!use) continue;
    const used = await useManeuver(item);
    if (!used) continue;
    const rhythm = int(used["rhythm"]);
    const amount = 2 + rhythm;
    const dir = await choose(t("Tempo.Title"), t("Tempo.Change", { name: esc(c.name), amount }), [
      { key: "up", label: t("Tempo.Up", { amount }) },
      { key: "down", label: t("Tempo.Down", { amount }) }
    ]);
    if (!dir) continue;
    const shift = dir === "down" ? -amount : amount;
    out.push({ combatant: c, shift });
    const notes = [t(shift > 0 ? "Tempo.Increased" : "Tempo.Decreased", { amount })];
    if (used["intermission"]) notes.push(t("Tempo.Intermission"));
    await chatNote(c.actor, t("Tempo.Uses", { name: c.name }), notes);
  }
  return out;
}

/* -------------------------------------------- */
/*  Expire "until the start of your next turn"   */
/* -------------------------------------------- */

/** Remove this module's temporary effects (Full Dodge, Saver) when their owner's turn starts. */
export async function expireTurnStartEffects(combat) {
  const actor = combat.combatant?.actor;
  if (!actor) return;
  const ids = actor.effects.filter(e => e.getFlag(MOD, "untilTurnStart")).map(e => e.id);
  if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
}
