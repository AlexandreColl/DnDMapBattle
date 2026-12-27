// Roster in the sidebar: allies and enemies, with inline initiative.
import { $, $$, revokeIfBlob } from "./dom.js";
import { makeDraggable } from "./drag.js";
import { calculateVision } from "./grid.js";
import { t } from "./i18n.js";
import { characterSize, coveredCells, resizeCharacter } from "./lib/size.js";
import { canControl, isDm } from "./roles.js";
import { CELL, EVENTS, LIMITS } from "./shared/protocol.js";
import { emit } from "./socket.js";
import { state } from "./state.js";
import { renderTokens } from "./tokens.js";
import { paintAvatar, passTurnFrom, setInitiative } from "./turns.js";
import { confirmDialog, icon, toast } from "./ui.js";

const allies = $("#roster-allies");
const enemies = $("#roster-enemies");
const enemiesTitle = $("#enemies-title");

function createCharacterItem(char) {
  const item = document.createElement("div");
  item.className = "char-item";
  item.dataset.charId = char.id;
  const controllable = canControl(char);
  item.classList.toggle("locked", !controllable);
  if (controllable) item.title = t("roster.dragHint");

  const avatar = document.createElement("span");
  avatar.className = "avatar";
  paintAvatar(avatar, char);

  const name = document.createElement("span");
  name.className = "char-name";
  name.textContent = char.name;

  const initiative = document.createElement("input");
  initiative.type = "number";
  initiative.className = "char-initiative";
  initiative.placeholder = "—";
  initiative.title = t("roster.initiative");
  initiative.value = char.initiative ?? "";
  // The item may outlive `char`, replaced by the updates from the server.
  const latest = () => state.characters.find((c) => c.id === char.id);
  initiative.addEventListener("change", () => {
    const current = latest();
    if (current) setInitiative(current, initiative.value.trim());
  });
  // On release: by then the browser has already saved ("change") on its own.
  initiative.addEventListener("keyup", (e) => {
    if (e.key === "Enter") initiative.blur();
  });
  // What was typed may have been capped, or changed by someone else. Going to
  // another window also fires this, but the field is still being typed in.
  initiative.addEventListener("blur", () => {
    if (document.activeElement === initiative) return;
    initiative.value = latest()?.initiative ?? "";
  });

  const removeBtn = document.createElement("button");
  removeBtn.className = "icon-btn ghost remove-char";
  removeBtn.title = t("roster.remove");
  removeBtn.append(icon("x"));
  removeBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    const ok = await confirmDialog({
      title: t("roster.removeTitle", { name: char.name }),
      message: t("roster.removeMessage"),
      confirmLabel: t("roster.removeConfirm"),
    });
    if (ok) removeCharacter(char.id);
  });

  // Players do not see enemy initiative, and cannot remove anyone.
  if (!controllable) initiative.hidden = true;
  if (!isDm()) removeBtn.hidden = true;

  const hiddenMark = icon("eye-off");
  hiddenMark.classList.add("hidden-mark");
  hiddenMark.setAttribute("aria-hidden", "false");
  hiddenMark.setAttribute("role", "img");
  hiddenMark.setAttribute("aria-label", t("roster.hidden"));

  item.append(avatar, name, hiddenMark, initiative, removeBtn);

  if (controllable) {
    makeDraggable(item, {
      kind: "char",
      id: char.id,
      image: avatar.style.backgroundImage,
      longPressOnTouch: true,
    });
  }
  return item;
}

/**
 * Fills `list` with `items`. If `typing` is one of them it stays in place:
 * taken out of the page, it would lose the focus and what is being typed.
 */
function fillList(list, items, typing) {
  const at = items.indexOf(typing);
  if (at === -1) {
    list.replaceChildren(...items);
    return;
  }
  for (const el of [...list.children]) if (el !== typing) el.remove();
  typing.before(...items.slice(0, at));
  typing.after(...items.slice(at + 1));
}

export function renderCharacters() {
  // Players only get the enemies they can see.
  enemiesTitle.textContent = isDm() ? t("roster.enemies") : t("roster.inSight");
  // Not ":focus", which does not match while the window is inactive.
  const focused = document.activeElement;
  /** @type {HTMLElement | null} */
  const typing = focused?.matches(".char-initiative")
    ? focused.closest(".char-item")
    : null;
  const itemsOf = (isEnemy) =>
    state.characters
      .filter((c) => c.isEnemy === isEnemy)
      .map((c) =>
        typing?.dataset.charId === String(c.id)
          ? typing
          : createCharacterItem(c),
      );
  fillList(allies, itemsOf(false), typing);
  fillList(enemies, itemsOf(true), typing);
  refreshRosterState();
}

/** Whether players can see this enemy: on the map, partly outside the fog. */
function visibleToPlayers(char) {
  if (!char?.isEnemy) return true;
  const token = state.tokens.find((t) => t.characterId === char.id);
  if (!token) return false;
  return coveredCells(token, characterSize(char)).some(({ row, col }) => {
    const cell = state.cellStates[row]?.[col];
    return Boolean(cell) && cell !== CELL.HIDDEN;
  });
}

/**
 * Dims characters that are not on the map and, for the DM, marks the
 * enemies the players cannot see.
 */
export function refreshRosterState() {
  const onBoard = new Set(state.tokens.map((t) => t.characterId));
  $$(".char-item").forEach((el) => {
    const id = Number(el.dataset.charId);
    const char = state.characters.find((c) => c.id === id);
    el.classList.toggle("off-board", !onBoard.has(id));
    el.querySelector(".hidden-mark").style.display =
      isDm() && !visibleToPlayers(char) ? "" : "none";
  });
}

export function addCharacter(char) {
  state.characters.push(char);
  state.nextCharId = Math.max(state.nextCharId, char.id + 1);
  renderCharacters();
  emit(EVENTS.CHARACTER_ADDED, {
    character: char,
    nextCharId: state.nextCharId,
  });
}

/** Changes a creature's size; its token moves back inside if needed. */
export function setSize(char, size) {
  if (!resizeCharacter(state, char.id, size)) {
    toast(t("size.noRoom"), { kind: "error" });
    return;
  }
  renderTokens();
  calculateVision();
  emit(EVENTS.SIZE_CHANGED, { charId: char.id, size });
}

/** Options for a size <select>: "Large (2×2)" and so on. */
export function sizeOptions() {
  return Array.from({ length: LIMITS.maxSize }, (_, i) => {
    const option = document.createElement("option");
    option.value = String(i + 1);
    option.textContent = t(`size.${i + 1}`);
    return option;
  });
}

export function clearCharacters() {
  state.characters.forEach((c) => revokeIfBlob(c.imageUrl));
  state.characters = [];
  state.tokens = [];
}

export function removeCharacter(charId) {
  passTurnFrom(charId);
  state.characters = state.characters.filter((c) => c.id !== charId);
  state.tokens = state.tokens.filter((t) => t.characterId !== charId);
  renderCharacters();
  renderTokens();
  calculateVision();
  emit(EVENTS.CHARACTER_REMOVED, { charId });
}
