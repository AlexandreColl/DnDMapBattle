// Map background image.
import {
  $,
  gridOverlay,
  mapBg,
  readFileAsDataURL,
  revokeIfBlob,
} from "./dom.js";
import {
  autoFitGrid,
  updateEmptyState,
  updateGridInfo,
  updateGridLayout,
} from "./grid.js";
import { t } from "./i18n.js";
import { cssUrl, isSafeImageUrl } from "./lib/sanitize.js";
import { EVENTS } from "./shared/protocol.js";
import { emit, fitsInMessage } from "./socket.js";
import { state } from "./state.js";
import { toast } from "./ui.js";

const thumb = $("#map-thumb");
const mapName = $("#map-name");

function showMapInPicker(src, name) {
  thumb.style.backgroundImage = src ? cssUrl(src) : "";
  mapName.textContent = src ? name || t("map.loaded") : t("map.load");
}

/**
 * Shows `src` as the map (or clears it when null). `dataUrl` is what gets
 * synced and saved; it defaults to `src`. With `autoFit`, the grid inputs are
 * adjusted to square cells when there is no grid yet.
 */
export function setMapImage(
  src,
  { dataUrl = src, autoFit = false, name = "" } = {},
) {
  if (state.mapImage !== src) revokeIfBlob(state.mapImage);

  if (!src || !isSafeImageUrl(src)) {
    state.mapImage = null;
    state.mapDataURL = null;
    state.imageNaturalWidth = 0;
    state.imageNaturalHeight = 0;
    mapBg.style.backgroundImage = "";
    showMapInPicker(null);
    updateGridInfo();
    updateEmptyState();
    return;
  }

  state.mapImage = src;
  state.mapDataURL = dataUrl;
  mapBg.style.backgroundImage = cssUrl(src);
  showMapInPicker(src, name);
  updateEmptyState();

  const img = new Image();
  img.onload = () => {
    if (state.mapImage !== src) return; // replaced while loading
    state.imageNaturalWidth = img.naturalWidth;
    state.imageNaturalHeight = img.naturalHeight;
    if (gridOverlay.classList.contains("has-grid")) updateGridLayout();
    else if (autoFit) autoFitGrid(false);
    updateGridInfo();
  };
  img.src = src;
}

export function initMap() {
  $("#map-upload").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // so the same file can be picked again
    if (!file) return;
    const dataUrl = await readFileAsDataURL(file);
    if (!fitsInMessage({ mapImage: dataUrl })) {
      // Base64 takes 4 bytes for every 3 of the file.
      const max = Math.floor((state.maxPayloadBytes * 0.75) / 1024 ** 2);
      toast(t("map.tooLarge", { max }), { kind: "error", duration: 6000 });
      return;
    }
    setMapImage(URL.createObjectURL(file), {
      dataUrl,
      autoFit: true,
      name: file.name,
    });
    emit(EVENTS.MAP_CHANGED, { mapImage: dataUrl });
  });
}
