/**
 * DC20 - Individual 5e Initiative  (v1.1.1)
 *
 * Every combatant rolls its own d20 initiative (like D&D 5e).
 * The only combatants that are "linked" under another combatant are real DC20
 * companions (actor.type === "companion") whose owner is also in the combat AND
 * which are set to share initiative with their owner in the DC20 actor settings.
 * Nothing is guessed from names, ownership or token distance any more.
 */

import { promptInitiativeManeuvers, promptTempoShift, expireTurnStartEffects } from "./maneuvers.js";
import { createManeuverItems } from "./items.js";

const MOD = "dc20-individual-initiative";

/* -------------------------------------------- */
/*  Helpers                                      */
/* -------------------------------------------- */

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Initiative modifier as the DC20 system calculates it (AGI check + Combat Mastery). */
function getInitiativeModifier(actor) {
  const sys = actor?.system;
  if (!sys) return 0;
  if (sys.special?.initiative !== undefined) return num(sys.special.initiative);
  const agi = sys.attributes?.agi?.check ?? sys.attributes?.agi?.value ?? sys.attributes?.agility?.value;
  const cm = sys.details?.combatMastery ?? 0;
  return num(agi) + num(cm);
}

/**
 * Advantage / disadvantage / bonuses that DC20 effects grant to Initiative.
 * DC20 stores them as JSON fragments in system.dynamicRollModifier.onYou.initiative,
 * e.g. '"value": 1, "type": "adv", "label": "Fast Reflexes"' or '"modifier": "+ 2", "label": "..."'.
 * Some compendium effects (e.g. Beastborn Fast Reflexes) use the key
 * system.rollLevel.onYou.initiative instead, so active effects are read for that key too.
 * Entries that need a confirmation popup or a macro are skipped.
 */
function getInitiativeEffects(actor) {
  const fragments = [];
  const stored = actor?.system?.dynamicRollModifier?.onYou?.initiative;
  if (Array.isArray(stored)) fragments.push(...stored);
  const seen = new Set(fragments);
  const effects = actor?.allApplicableEffects?.() ?? actor?.effects ?? [];
  for (const ef of effects) {
    if (ef.disabled) continue;
    for (const ch of ef.changes ?? []) {
      if (ch.key === "system.rollLevel.onYou.initiative" && typeof ch.value === "string" && !seen.has(ch.value)) {
        seen.add(ch.value);
        fragments.push(ch.value);
      }
    }
  }

  let level = 0, adv = 0, dis = 0, bonus = "";
  const labels = [];
  for (const frag of fragments) {
    let m;
    try { m = JSON.parse(`{${frag}}`); } catch (e) { continue; }
    if (!m || m.confirmation || m.runMacro) continue;
    if (m.applyOnlyForId && m.applyOnlyForId !== actor.id) continue;
    const v = num(m.value);
    if (v && m.type === "adv") { level += v; adv += v; labels.push(m.label); }
    if (v && m.type === "dis") { level -= v; dis += v; labels.push(m.label); }
    if (m.modifier) {
      const mod = String(m.modifier).trim();
      if (Roll.validate(/^[+-]/.test(mod) ? mod : `+ ${mod}`)) {
        bonus += /^[+-]/.test(mod) ? ` ${mod}` : ` + ${mod}`;
        labels.push(m.label);
      }
    }
  }
  return { level, adv, dis, bonus, labels: labels.filter(Boolean) };
}

/** Owner actor of a DC20 companion, or null. Only real companions qualify. */
function getCompanionOwner(actor) {
  if (!actor || actor.type !== "companion") return null;
  return actor.companionOwner ?? game.actors.get(actor.system?.companionOwnerId) ?? null;
}

function sharesInitiative(actor) {
  // Default: follow the companion's own DC20 setting.
  if (game.settings.get(MOD, "linkMode") === "always") return true;
  return !!actor.system?.shareWithCompanionOwner?.initiative;
}

/**
 * Map of companion combatant id -> owner combatant, for one combat.
 * Built once per call (cheap) instead of searching per combatant.
 */
function buildLinkMap(combat) {
  const map = new Map();
  if (game.settings.get(MOD, "linkMode") === "never") return map;
  const byActor = new Map();
  for (const c of combat.combatants) {
    if (c.actorId && !getCompanionOwner(c.actor) && !byActor.has(c.actorId)) byActor.set(c.actorId, c);
  }
  for (const c of combat.combatants) {
    const owner = getCompanionOwner(c.actor);
    if (!owner || !sharesInitiative(c.actor)) continue;
    const master = byActor.get(owner.id);
    if (master && master.id !== c.id) map.set(c.id, master);
  }
  return map;
}

const tieKey = c => num(c.getFlag(MOD, "tie"));

/* -------------------------------------------- */
/*  Settings & config                            */
/* -------------------------------------------- */

Hooks.once("init", () => {
  game.settings.register(MOD, "rerollRound", {
    name: "Reroll Initiative Each Round",
    hint: "Reroll every combatant's initiative at the start of each new round.",
    scope: "world", config: true, type: Boolean, default: false
  });
  game.settings.register(MOD, "maneuvers", {
    name: "Initiative Maneuvers",
    hint: "Offer the homebrew Initiate and Delay maneuvers when initiative is rolled, and Tempo Shift at the end of a round. Players' characters and NPCs with these maneuvers are asked each time and can decline. Costs are taken from the AP and Stamina of the creature using it.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MOD, "createItems", {
    name: "Create Maneuver Items",
    hint: "Tick and save to (re)create the Initiate, Delay and Tempo Shift maneuver items in the Initiative Maneuvers compendium. Missing ones are created automatically the first time the module runs.",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: async v => {
      if (!v || !game.user.isGM) return;
      const n = await createManeuverItems();
      ui.notifications.info(n ? `Created ${n} maneuver item(s) in the "Initiative Maneuvers" compendium.` : "The maneuver items already exist.");
      await game.settings.set(MOD, "createItems", false);
    }
  });
  game.settings.register(MOD, "packSeeded", { scope: "world", config: false, type: Boolean, default: false });
  game.settings.register(MOD, "linkMode", {
    name: "Companion Initiative",
    hint: "Which DC20 companions act together with their owner. Regular tokens and NPCs are never linked.",
    scope: "world", config: true, type: String, default: "shared",
    choices: {
      shared: "Only companions set to share initiative with their owner (DC20 default)",
      always: "All companions whose owner is in the combat",
      never: "Nobody - every token rolls for itself"
    }
  });

  CONFIG.ui.combat = foundry.applications?.sidebar?.tabs?.CombatTracker ?? globalThis.CombatTracker ?? CONFIG.ui.combat;
  CONFIG.Combat.initiative = { formula: "1d20", decimals: 0 };
});

/* -------------------------------------------- */
/*  Combat overrides (applied once)              */
/* -------------------------------------------- */

let applied = false;
function applyCombatOverrides() {
  if (applied) return;
  const CombatClass = CONFIG.Combat.documentClass;
  if (!CombatClass) return;
  applied = true;
  const proto = CombatClass.prototype;

  proto._sortCombatants = function (a, b) {
    const ia = Number.isFinite(a.initiative) ? a.initiative : -Infinity;
    const ib = Number.isFinite(b.initiative) ? b.initiative : -Infinity;
    if (ia !== ib) return ib - ia;
    const ta = tieKey(a), tb = tieKey(b);
    if (ta !== tb) return tb - ta;
    return (a.id > b.id) ? 1 : -1;
  };

  proto.rollInitiative = async function (ids, { messageOptions = {}, updateTurn = true } = {}) {
    ids = typeof ids === "string" ? [ids] : Array.from(ids ?? []);
    const links = buildLinkMap(this);

    // Rolling an owner also rolls its linked companions.
    const wanted = new Set(ids.filter(id => this.combatants.has(id)));
    for (const [compId, master] of links) if (wanted.has(master.id)) wanted.add(compId);
    // A companion rolled on its own that is linked follows its owner.
    for (const id of [...wanted]) {
      const master = links.get(id);
      if (master) wanted.add(master.id);
    }

    const regular = [...wanted].map(id => this.combatants.get(id)).filter(c => c && !links.has(c.id) && c.actor);
    const linked = [...wanted].map(id => this.combatants.get(id)).filter(c => c && links.has(c.id));
    if (!regular.length && !linked.length) return this;

    // Homebrew maneuvers (Initiate / Delay) chosen before the roll.
    const maneuvers = await promptInitiativeManeuvers(regular);

    // Roll all regular combatants in parallel.
    const rolls = await Promise.all(regular.map(async c => {
      const mod = getInitiativeModifier(c.actor);
      const fx = getInitiativeEffects(c.actor);
      const dice = Math.abs(fx.level) + 1;
      const keep = fx.level > 0 ? "kh" : fx.level < 0 ? "kl" : "";
      const d20 = keep ? `${dice}d20${keep}` : "1d20";
      const pending = c.getFlag(MOD, "rally");
      if (pending?.die) { fx.bonus += ` + 1d${pending.die}`; fx.labels.push(`Rally from ${pending.from} 1d${pending.die}`); }
      const man = maneuvers.get(c.id);
      if (man) { fx.bonus += man.bonus; fx.labels.push(man.label); }
      const formula = `${d20} + ${mod}${fx.bonus}`;
      const roll = await new Roll(formula, c.actor.getRollData?.() ?? {}).evaluate();
      return { c, roll, mod, fx };
    }));

    // Tie-break: higher modifier first, then a random but stable value.
    const updates = rolls.map(({ c, roll, mod }) => ({
      _id: c.id,
      initiative: Math.round(roll.total),
      [`flags.${MOD}.tie`]: mod + Math.random() * 0.5
    }));
    const results = new Map(rolls.map(r => [r.c.id, Math.round(r.roll.total)]));

    for (const c of linked) {
      const master = links.get(c.id);
      const init = results.get(master.id) ?? master.initiative;
      if (init === null || init === undefined) continue;
      updates.push({ _id: c.id, initiative: init, [`flags.${MOD}.tie`]: tieKey(master) - 0.01 });
    }

    for (const u of updates) {
      if (this.combatants.get(u._id)?.getFlag(MOD, "rally")) u[`flags.${MOD}.-=rally`] = null;
    }
    await this.updateEmbeddedDocuments("Combatant", updates);

    // One chat message for the whole batch.
    const messages = rolls.map(({ c, roll, mod, fx }) => {
      const d20 = roll.dice[0]?.total ?? "?";
      const note = fx.level > 0 ? " ADV" : fx.level < 0 ? " DIS" : "";
      const why = fx.labels.length ? ` [${fx.labels.join(", ")}]` : "";
      return foundry.utils.mergeObject({
        speaker: ChatMessage.getSpeaker({ actor: c.actor, token: c.token, alias: c.name }),
        flavor: game.i18n.format("COMBAT.RollsInitiative", { name: c.name }) + ` (d20 ${d20}${note} ${mod >= 0 ? "+" : "-"} ${Math.abs(mod)}${fx.bonus}${why})`,
        flags: { "core.initiativeRoll": true },
        rolls: [roll],
        sound: CONFIG.sounds.dice,
        whisper: c.hidden || c.token?.hidden ? ChatMessage.getWhisperRecipients("GM").map(u => u.id) : []
      }, messageOptions);
    });
    if (messages.length) await ChatMessage.implementation.create(messages);

    if (updateTurn && this.started) {
      const current = this.combatant?.id;
      this.setupTurns();
      const turn = this.turns.findIndex(t => t.id === current);
      if (turn >= 0) await this.update({ turn });
    }
    return this;
  };

  proto.rollAll = function (options) {
    return this.rollInitiative(this.combatants.map(c => c.id), options);
  };

  proto.rollNPC = function (options) {
    return this.rollInitiative(this.combatants.filter(c => !c.actor?.hasPlayerOwner).map(c => c.id), options);
  };

  proto.startCombat = async function () {
    const unrolled = this.combatants.filter(c => c.initiative === null || c.initiative === undefined).map(c => c.id);
    if (unrolled.length) await this.rollInitiative(unrolled, { updateTurn: false });
    this.setupTurns();
    return this.update({ round: 1, turn: 0 });
  };
}

Hooks.once("setup", applyCombatOverrides);
Hooks.once("ready", async () => {
  applyCombatOverrides();
  // First run: create the maneuver items once (deleting them later will not recreate them).
  if (game.user.isGM && game.system.id === "dc20rpg") {
    try {
      await createManeuverItems(); // creates missing items, repairs older ones
      if (!game.settings.get(MOD, "packSeeded")) await game.settings.set(MOD, "packSeeded", true);
    } catch (e) { console.error(`${MOD} | could not create maneuver items`, e); }
  }
});

/* -------------------------------------------- */
/*  Per-round reroll                             */
/* -------------------------------------------- */

Hooks.on("combatRound", async combat => {
  if (!game.user.isActiveGM) return;
  if (game.settings.get(MOD, "rerollRound")) {
    // Initiative is rolled again, so there is nothing for Tempo Shift to change.
    await combat.rollAll({ updateTurn: false });
    combat.setupTurns();
    await combat.update({ turn: 0 });
    return;
  }

  // Homebrew Tempo Shift: adjust initiative at the end of a round.
  const shifts = await promptTempoShift(combat);
  if (!shifts.length) return;
  const links = buildLinkMap(combat);
  const updates = [];
  for (const { combatant, shift } of shifts) {
    const init = (combatant.initiative ?? 0) + shift;
    updates.push({ _id: combatant.id, initiative: init });
    for (const [compId, master] of links) if (master.id === combatant.id) updates.push({ _id: compId, initiative: init });
  }
  await combat.updateEmbeddedDocuments("Combatant", updates);
  combat.setupTurns();
  await combat.update({ turn: 0 });
});

/* -------------------------------------------- */
/*  Tracker decoration (linked companions only)  */
/* -------------------------------------------- */

Hooks.on("renderCombatTracker", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  const combat = app.viewed ?? game.combat;
  if (!root || !combat) return;
  const links = buildLinkMap(combat);
  if (!links.size) return;

  for (const [compId, master] of links) {
    const row = root.querySelector(`[data-combatant-id="${compId}"]`);
    if (!row || row.classList.contains("dc20ii-linked")) continue;
    row.classList.add("dc20ii-linked");
    row.style.marginLeft = "1.2em";
    row.style.borderLeft = "2px dashed var(--color-border-light-tertiary, #888)";
    row.querySelector(".token-initiative")?.style.setProperty("display", "none");
    const nameEl = row.querySelector(".token-name strong, .token-name h4, .combatant-name");
    if (nameEl) {
      const tag = document.createElement("span");
      tag.textContent = ` (${master.name})`;
      tag.style.opacity = "0.7";
      nameEl.appendChild(tag);
    }
  }
});

// Full Dodge / Saver end when the character's turn starts.
Hooks.on("updateCombat", (combat, changes) => {
  if (!game.user.isActiveGM || !combat.started) return;
  if (!("turn" in changes) && !("round" in changes)) return;
  expireTurnStartEffects(combat);
});

Hooks.on("preCreateCombatant", c => c.updateSource({ initiative: null }));
