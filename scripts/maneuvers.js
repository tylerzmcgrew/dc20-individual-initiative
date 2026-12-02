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
  data.name = "Full Dodge (Delay)";
  data.disabled = false;
  delete data.duration; // removed by this module at the start of your turn instead
  data.flags = { ...(data.flags ?? {}), [MOD]: { untilTurnStart: true } };
  return actor.createEmbeddedDocuments("ActiveEffect", [data]);
}

/** Advantage on Physical Saves until the start of your next turn. */
async function applySaver(actor, origin) {
  const adv = '"value": 1, "type": "adv", "label": "Saver"';
  return addTempEffect(actor, origin, {
    name: "Saver (Delay)",
    description: "<p>You have <strong>ADV</strong> on Physical Saves until the start of your next turn.</p>",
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
  ui.notifications.info("Taunter: target the creature you can see, then click Roll.");
  await item.roll();
}

/** Ask the player to pick one of several choices. Returns the key, or null. */
async function choose(title, content, choices, skipLabel = "Neither") {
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
        window: { title: "Rally" },
        content: `<p>${esc(self.name)}: choose up to ${max} additional ally${max > 1 ? "s" : ""} within 10 spaces who also gain the Help Die.</p><form>${rows}</form>`,
        rejectClose: false,
        buttons: [
          { action: "ok", label: "Confirm", default: true, callback: (ev, btn) => [...btn.form.querySelectorAll("input[name=ally]:checked")].map(i => i.value) },
          { action: "skip", label: "No allies", callback: () => [] }
        ]
      });
    } catch (e) { ids = []; }
    ids = ids ?? [];
    if (ids.length > max) { ui.notifications.warn(`Rally allows up to ${max} ally${max > 1 ? "s" : ""}.`); continue; }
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
      key = await choose("Initiative Maneuver", `${esc(c.name)} can use Initiate or Delay (one of them) for this initiative roll.`, [
        { key: "initiate", label: "Initiate (+1d4 Help Die)" },
        { key: "delay", label: "Delay (-1d4, full dodge)" }
      ], "Neither");
    } else {
      const only = ini ?? del;
      key = await choose("Initiative Maneuver", `Does ${esc(c.name)} use ${esc(only.name)} for this initiative roll?`, [
        ini ? { key: "initiate", label: `Use ${esc(ini.name)}` } : { key: "delay", label: `Use ${esc(del.name)}` }
      ], "Don't use");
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
          const label = `${item.name} from ${c.name} 1d${die}`;
          if (batch.has(a.id)) {
            add(a.id, ` + 1d${die}`, label);
            notes.push(`Rally: ${a.name} adds the 1d${die} Help Die to the initiative roll being made now.`);
          } else if (Number.isFinite(a.initiative)) {
            // Already rolled: roll the Help Die now and add it to their current initiative.
            const r = await new Roll(`1d${die}`).evaluate();
            await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor: a.actor }), flavor: `${a.name}: Rally Help Die from ${c.name}` });
            await a.update({ initiative: a.initiative + r.total });
            notes.push(`Rally: ${a.name} adds ${r.total} (1d${die}) to their initiative.`);
          } else {
            // Has not rolled yet: keep the die for their next initiative roll.
            await a.setFlag(MOD, "rally", { die, from: c.name });
            notes.push(`Rally: ${a.name} will add 1d${die} to their next initiative roll.`);
          }
        }
        if (!allies.length) notes.push("Rally: no ally was selected.");
      }
      if (used["fast footed"]) notes.push(`Fast Footed: take the Dash action now${rally ? " (each Rally target ally also dashes)" : ""}.`);
    } else {
      try { await applyFullDodge(c.actor, item); notes.push("Full Dodge applied until the start of your next turn (see Temporary effects)."); }
      catch (e) { console.warn(MOD, e); notes.push("Full dodge benefits apply (could not add the effect automatically)."); }
      if (used["saver"]) {
        try { await applySaver(c.actor, item); notes.push("Saver: advantage on Physical Saves until the start of your next turn (see Temporary effects)."); }
        catch (e) { console.warn(MOD, e); notes.push("Saver: advantage on Physical Saves until the start of your next turn."); }
      }
      const taunt = int(used["taunter"]);
      for (let n = 0; n < taunt; n++) {
        try { await freeTaunt(c.actor); notes.push(`Taunter: Taunt action ${n + 1} made.`); }
        catch (e) { console.warn(MOD, e); notes.push(`Taunter: make a Taunt action against a creature you can see in range.`); }
      }
    }
    add(c.id, ` ${key === "initiate" ? "+" : "-"} 1d${die}`, `${item.name} 1d${die}`);
    await chatNote(c.actor, `${c.name}: ${item.name} adds ${key === "initiate" ? "+" : "-"}1d${die} to initiative`, notes);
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
    const use = await choose("Tempo Shift", `The round has ended. Does ${esc(c.name)} use ${esc(item.name)}? (current initiative ${esc(c.initiative ?? "-")})`, [
      { key: "yes", label: "Use Tempo Shift" }
    ], "Don't use");
    if (!use) continue;
    const used = await useManeuver(item);
    if (!used) continue;
    const rhythm = int(used["rhythm"]);
    const amount = 2 + rhythm;
    const dir = await choose("Tempo Shift", `Change ${esc(c.name)}'s initiative by ${amount}.`, [
      { key: "up", label: `Increase by ${amount}` },
      { key: "down", label: `Decrease by ${amount}` }
    ]);
    if (!dir) continue;
    const shift = dir === "down" ? -amount : amount;
    out.push({ combatant: c, shift });
    const notes = [`Initiative ${shift > 0 ? "increased" : "decreased"} by ${amount}.`];
    if (used["intermission"]) notes.push("Intermission: take the Dash action now. Creatures you pass on the initiative list are treated as if you took a full disengage.");
    await chatNote(c.actor, `${c.name} uses Tempo Shift`, notes);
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
