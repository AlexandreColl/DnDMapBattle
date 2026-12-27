// Temporary: shows what Firefox does to the initiative field being typed in.
import {
  addCharacter,
  cell,
  dragTo,
  expect,
  generateGrid,
  test,
} from "./fixtures.js";
/* global window, document, MutationObserver -- used inside the page */

const remote = (dm) =>
  dm
    .locator(".char-item", { hasText: "Cid" })
    .locator(".char-initiative")
    .evaluate((/** @type {any} */ el) => {
      el.value = "12";
      el.dispatchEvent(new Event("change"));
    });
const mouse = (dm) => dragTo(dm, dm.locator(".token"), cell(dm, 3, 5));

/** @type {Record<string, (o: { dm: any, player: any, input: any }) => Promise<unknown>>} */
const cases = {
  nothing: async () => {},
  remote: ({ dm }) => remote(dm),
  "fake blur": ({ input }) => input.dispatchEvent("blur"),
  "fake change": ({ input }) => input.dispatchEvent("change"),
  mouse: ({ dm }) => mouse(dm),
  "mouse and front": async ({ dm, player }) => {
    await mouse(dm);
    await player.bringToFront();
  },
};

for (const [name, between] of Object.entries(cases)) {
  test(`probe: ${name}`, async ({ openDm, openPlayer, browserName }) => {
    test.skip(browserName !== "firefox" && !process.env.PROBE);
    const dm = await openDm();
    const player = await openPlayer();
    await generateGrid(dm, 5, 8);
    for (const n of ["Aria", "Bea", "Cid"]) await addCharacter(dm, { name: n });
    await dragTo(
      dm,
      dm.locator(".char-item", { hasText: "Aria" }),
      cell(dm, 1, 1),
    );
    await expect(cell(player, 1, 1).locator(".token")).toBeVisible();
    const input = player
      .locator(".char-item", { hasText: "Bea" })
      .locator(".char-initiative");
    await input.evaluate((/** @type {any} */ el) => {
      const w = /** @type {any} */ (window);
      w.probe = { el, log: [] };
      for (const type of "focus blur change input keydown keypress beforeinput pointerdown".split(
        " ",
      )) {
        window.addEventListener(
          type,
          (/** @type {any} */ e) => {
            const at = e.target === el ? "field" : (e.target.tagName ?? "win");
            w.probe.log.push(
              `${type}${e.key ? `(${e.key})` : ""}@${at}${e.isTrusted ? "" : "*"}=${el.value}`,
            );
          },
          true,
        );
      }
      new MutationObserver((records) => {
        for (const r of records) {
          for (const n of r.removedNodes) {
            if (n.contains(el)) w.probe.log.push("REMOVED");
          }
        }
      }).observe(document, { childList: true, subtree: true });
    });
    const report = async (step) => {
      await player.waitForTimeout(300);
      return player.evaluate((label) => {
        const { el, log } = /** @type {any} */ (window).probe;
        const active = document.activeElement;
        return `${label}: value=${el.value} connected=${el.isConnected} active=${active === el ? "field" : active?.tagName} hasFocus=${document.hasFocus()} [${log.splice(0).join(" ")}]`;
      }, step);
    };
    const lines = [];
    await input.click();
    await player.keyboard.type("1");
    lines.push(await report("typed 1"));
    await between({ dm, player, input });
    lines.push(await report("between"));
    await player.keyboard.type("7");
    lines.push(await report("typed 7"));
    await player.keyboard.press("Enter");
    lines.push(await report("enter"));
    const seen = await dm
      .locator(".char-item", { hasText: "Bea" })
      .locator(".char-initiative")
      .inputValue();
    throw new Error(`PROBE ${name} | DM sees ${seen}\n${lines.join("\n")}`);
  });
}
