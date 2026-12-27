import { EVENTS, LIMITS } from "../public/js/shared/protocol.js";
import { matrixMatches } from "../public/js/lib/geometry.js";
import {
  normalizeConditions,
  normalizeHealth,
} from "../public/js/lib/health.js";
import {
  characterSize,
  fitsGrid,
  resizeCharacter,
} from "../public/js/lib/size.js";
import { schemas } from "./validation.js";

export class RejectedEventError extends Error {}

function reject(message) {
  throw new RejectedEventError(message);
}

export function createGameState() {
  return {
    mapImage: null,
    gridRows: 0,
    gridCols: 0,
    cellStates: [],
    wallCells: [],
    characters: [],
    tokens: [],
    nextCharId: 1,
    nextTokenId: 1,
    zoom: 1,
    panX: 0,
    panY: 0,
    currentTurnId: null,
  };
}

export function resetGameState(state) {
  Object.assign(state, createGameState());
}

function assertGrid(state, m, label) {
  if (!matrixMatches(m, state.gridRows, state.gridCols)) {
    reject(`${label} no coincide con la cuadrícula actual`);
  }
}

function assertFits(state, row, col, char) {
  if (
    !fitsGrid(row, col, characterSize(char), state.gridRows, state.gridCols)
  ) {
    reject("posición fuera de la cuadrícula");
  }
}

/** Smallest id above `sent`, `current` and every id in `items`. */
function nextId(current, sent, items) {
  return Math.max(current, sent, ...items.map((item) => item.id + 1));
}

/** `char` with consistent hit points and no repeated conditions. */
function withHealth(char) {
  return {
    ...char,
    ...normalizeHealth(char.hp, char.maxHp),
    conditions: normalizeConditions(char.conditions),
  };
}

/** The first character with each id. */
function uniqueCharacters(characters) {
  const ids = new Set();
  return characters.filter((c) => !ids.has(c.id) && ids.add(c.id));
}

/**
 * Tokens whole on the grid, of a known character, with no repeated id and at most
 * one per character. Clients send consistent boards; this keeps a stale
 * client or an old save from breaking what the role filter relies on.
 */
function tokensOnBoard(tokens, characters, rows, cols) {
  const sizes = new Map(characters.map((c) => [c.id, characterSize(c)]));
  const ids = new Set();
  const owners = new Set();
  return tokens.filter((t) => {
    const keep =
      sizes.has(t.characterId) &&
      fitsGrid(t.row, t.col, sizes.get(t.characterId), rows, cols) &&
      !ids.has(t.id) &&
      !owners.has(t.characterId);
    if (keep) {
      ids.add(t.id);
      owners.add(t.characterId);
    }
    return keep;
  });
}

/**
 * One reducer per client event. Each one validates the raw payload, applies it
 * to `state` and returns the sanitized payload to broadcast to the other
 * clients. Invalid payloads throw (ZodError or RejectedEventError) and leave
 * `state` untouched.
 */
export const reducers = {
  [EVENTS.STATE_FULL](state, raw) {
    const data = schemas.stateFull.parse(raw);
    if (!matrixMatches(data.cellStates, data.gridRows, data.gridCols)) {
      reject("cellStates no coincide con la cuadrícula");
    }
    if (
      data.wallCells.length &&
      !matrixMatches(data.wallCells, data.gridRows, data.gridCols)
    ) {
      reject("wallCells no coincide con la cuadrícula");
    }
    data.characters = uniqueCharacters(data.characters).map(withHealth);
    data.tokens = tokensOnBoard(
      data.tokens,
      data.characters,
      data.gridRows,
      data.gridCols,
    );
    data.nextCharId = nextId(1, data.nextCharId, data.characters);
    data.nextTokenId = nextId(1, data.nextTokenId, data.tokens);
    Object.assign(state, data);
    return data;
  },

  [EVENTS.STATE_CLEARED](state) {
    resetGameState(state);
    return undefined;
  },

  [EVENTS.MAP_CHANGED](state, raw) {
    const data = schemas.mapChanged.parse(raw);
    state.mapImage = data.mapImage;
    return data;
  },

  [EVENTS.GRID_GENERATED](state, raw) {
    const data = schemas.gridGenerated.parse(raw);
    if (
      !matrixMatches(data.cellStates, data.gridRows, data.gridCols) ||
      !matrixMatches(data.wallCells, data.gridRows, data.gridCols)
    ) {
      reject("las matrices no coinciden con la cuadrícula");
    }
    data.tokens = tokensOnBoard(
      data.tokens,
      state.characters,
      data.gridRows,
      data.gridCols,
    );
    data.nextTokenId = nextId(state.nextTokenId, data.nextTokenId, data.tokens);
    Object.assign(state, data);
    return data;
  },

  [EVENTS.CHARACTER_ADDED](state, raw) {
    const data = schemas.characterAdded.parse(raw);
    if (state.characters.length >= LIMITS.maxCharacters) {
      reject("demasiados personajes");
    }
    // Two DMs adding at the same time pick the same id.
    if (state.characters.some((c) => c.id === data.character.id)) {
      reject("ya hay un personaje con ese id");
    }
    data.character = withHealth(data.character);
    state.characters.push(data.character);
    state.nextCharId = nextId(state.nextCharId, data.nextCharId, [
      data.character,
    ]);
    return data;
  },

  [EVENTS.CHARACTER_REMOVED](state, raw) {
    const data = schemas.characterRemoved.parse(raw);
    state.characters = state.characters.filter((c) => c.id !== data.charId);
    state.tokens = state.tokens.filter((t) => t.characterId !== data.charId);
    if (state.currentTurnId === data.charId) state.currentTurnId = null;
    return data;
  },

  [EVENTS.TOKEN_PLACED](state, raw) {
    const data = schemas.tokenPlaced.parse(raw);
    const char = state.characters.find((c) => c.id === data.characterId);
    if (!char) reject("personaje desconocido");
    assertFits(state, data.row, data.col, char);
    const existing = state.tokens.find(
      (t) => t.characterId === data.characterId,
    );
    if (existing) {
      existing.row = data.row;
      existing.col = data.col;
    } else {
      if (state.tokens.some((t) => t.id === data.token.id)) {
        reject("ya hay una ficha con ese id");
      }
      // Ids are given in order. One far ahead would use them up: no more
      // tokens could be placed, and the autosave would not load.
      if (data.token.id > state.nextTokenId) {
        reject("id de ficha fuera de orden");
      }
      state.tokens.push({
        ...data.token,
        characterId: data.characterId,
        row: data.row,
        col: data.col,
      });
      state.nextTokenId = Math.max(state.nextTokenId, data.token.id + 1);
    }
    data.nextTokenId = state.nextTokenId;
    return data;
  },

  [EVENTS.TOKEN_REMOVED](state, raw) {
    const data = schemas.tokenRemoved.parse(raw);
    state.tokens = state.tokens.filter((t) => t.id !== data.tokenId);
    return data;
  },

  [EVENTS.FOG_UPDATED](state, raw) {
    const data = schemas.fogUpdated.parse(raw);
    assertGrid(state, data.cellStates, "cellStates");
    state.cellStates = data.cellStates;
    return data;
  },

  [EVENTS.WALLS_SET](state, raw) {
    const data = schemas.wallsSet.parse(raw);
    assertGrid(state, data.wallCells, "wallCells");
    state.wallCells = data.wallCells;
    return data;
  },

  // Nothing to store: each device keeps its own view.
  [EVENTS.VIEW_CENTERED](_state, raw) {
    return schemas.viewCentered.parse(raw);
  },

  [EVENTS.INITIATIVE_CHANGED](state, raw) {
    const data = schemas.initiativeChanged.parse(raw);
    const char = state.characters.find((c) => c.id === data.charId);
    if (char) char.initiative = data.initiative;
    return data;
  },

  [EVENTS.HEALTH_CHANGED](state, raw) {
    const data = schemas.healthChanged.parse(raw);
    const health = normalizeHealth(data.hp, data.maxHp);
    const char = state.characters.find((c) => c.id === data.charId);
    if (char) Object.assign(char, health);
    return { charId: data.charId, ...health };
  },

  [EVENTS.CONDITIONS_CHANGED](state, raw) {
    const data = schemas.conditionsChanged.parse(raw);
    const conditions = normalizeConditions(data.conditions);
    const char = state.characters.find((c) => c.id === data.charId);
    if (char) char.conditions = conditions;
    return { charId: data.charId, conditions };
  },

  // A token that no longer fits moves back inside the grid.
  [EVENTS.SIZE_CHANGED](state, raw) {
    const data = schemas.sizeChanged.parse(raw);
    if (!resizeCharacter(state, data.charId, data.size)) {
      reject("no cabe en la cuadrícula");
    }
    return data;
  },

  [EVENTS.TURN_CHANGED](state, raw) {
    const data = schemas.turnChanged.parse(raw);
    state.currentTurnId = data.charId;
    return data;
  },
};
