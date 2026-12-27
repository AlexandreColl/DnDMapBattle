// A DM and a player at the same table: changes must reach the other screen.
import {
  PNG,
  addCharacter,
  cell,
  dragTo,
  expect,
  generateGrid,
  test,
} from "./fixtures.js";

test("grid, characters and tokens are shared between players", async ({
  openDm,
  openPlayer,
}) => {
  const dm = await openDm();
  const player = await openPlayer();

  await generateGrid(dm, 6, 8);
  await expect(player.locator(".grid-cell")).toHaveCount(48);

  await addCharacter(dm, { name: "Aria" });
  await expect(player.locator(".char-item", { hasText: "Aria" })).toBeVisible();

  await dragTo(
    dm,
    dm.locator(".char-item", { hasText: "Aria" }),
    cell(dm, 2, 3),
  );
  await expect(cell(player, 2, 3).locator(".token")).toBeVisible();

  // Moving the token on the board moves it for everyone.
  await dragTo(dm, cell(dm, 2, 3).locator(".token"), cell(dm, 4, 6));
  await expect(cell(player, 4, 6).locator(".token")).toBeVisible();
  await expect(cell(player, 2, 3).locator(".token")).toHaveCount(0);
});

test("a map too large for the server is refused with a message", async ({
  openDm,
  openPlayer,
}) => {
  const dm = await openDm();
  const player = await openPlayer();
  const pickMap = (buffer) =>
    dm
      .locator("#map-upload")
      .setInputFiles({ name: "mapa.png", mimeType: "image/png", buffer });
  const hasMap = (page) =>
    page.locator("#map-bg").evaluate((el) => el.style.backgroundImage !== "");

  await pickMap(Buffer.concat([PNG, Buffer.alloc(13 * 1024 * 1024)]));
  await expect(dm.locator(".toast.error")).toContainText("el máximo son 12 MB");
  expect(await hasMap(dm)).toBe(false);

  await pickMap(PNG);
  await expect.poll(() => hasMap(player)).toBe(true);
  expect(await hasMap(dm)).toBe(true);
});

test("the token menu removes a token from the map", async ({
  openDm,
  openPlayer,
}) => {
  const dm = await openDm();
  const player = await openPlayer();
  await generateGrid(dm, 5, 5);
  await addCharacter(dm, { name: "Aria" });
  await dragTo(
    dm,
    dm.locator(".char-item", { hasText: "Aria" }),
    cell(dm, 1, 1),
  );
  await expect(player.locator(".token")).toHaveCount(1);

  await cell(dm, 1, 1).locator(".token").click();
  await expect(dm.locator("#token-menu")).toBeVisible();
  await dm.locator("#token-menu-remove").click();

  await expect(dm.locator(".token")).toHaveCount(0);
  await expect(player.locator(".token")).toHaveCount(0);
  // The character stays in the roster, dimmed.
  await expect(dm.locator(".char-item.off-board")).toHaveCount(1);
});

test("D removes the token under the mouse, not one that has moved away", async ({
  openDm,
  openPlayer,
}) => {
  const dm = await openDm();
  const player = await openPlayer();
  await generateGrid(dm, 5, 8);
  for (const [name, col] of Object.entries({ Aria: 1, Bea: 5 })) {
    await addCharacter(dm, { name });
    await dragTo(
      dm,
      dm.locator(".char-item", { hasText: name }),
      cell(dm, 1, col),
    );
  }

  // The DM points at Aria, and a player moves her: nothing under the mouse.
  await cell(dm, 1, 1).hover();
  await dragTo(
    player,
    cell(player, 1, 1).locator(".token"),
    cell(player, 3, 1),
  );
  await expect(cell(dm, 3, 1).locator(".token")).toBeVisible();
  await dm.keyboard.press("d");
  await expect(dm.locator(".token")).toHaveCount(2);

  // Another token moving does not get in the way of removing this one.
  await cell(dm, 3, 1).hover();
  await dragTo(
    player,
    cell(player, 1, 5).locator(".token"),
    cell(player, 3, 5),
  );
  await expect(cell(dm, 3, 5).locator(".token")).toBeVisible();
  await dm.keyboard.press("d");
  await expect(player.locator(".token")).toHaveCount(1);
  await expect(cell(player, 3, 5).locator(".token")).toBeVisible();
});

test("changes made offline are undone when the connection is back", async ({
  gameServer: { io },
  openDm,
}) => {
  const dm = await openDm();
  await generateGrid(dm, 5, 8);
  await addCharacter(dm, { name: "Aria" });
  await dragTo(
    dm,
    dm.locator(".char-item", { hasText: "Aria" }),
    cell(dm, 1, 1),
  );

  // The connection drops, and no new ones get through.
  const lost = dm.locator(".toast", { hasText: "Sin conexión" });
  io.engine.opts.allowRequest = (_req, done) => done("offline", false);
  for (const socket of io.sockets.sockets.values()) socket.conn.close();
  await expect(lost).toBeVisible();
  await dragTo(dm, dm.locator(".token"), cell(dm, 3, 6));
  await expect(cell(dm, 3, 6).locator(".token")).toBeVisible();

  io.engine.opts.allowRequest = undefined;
  await expect(cell(dm, 1, 1).locator(".token")).toBeVisible({
    timeout: 15_000,
  });
  await expect(lost).toHaveCount(0);

  // The DM and the server agree again: a new device sees the same.
  const other = await openDm();
  await expect(cell(other, 1, 1).locator(".token")).toBeVisible();
});

test("walls painted by one DM reach another DM", async ({ openDm }) => {
  const dm = await openDm();
  const coDm = await openDm();
  await generateGrid(dm, 5, 5);

  await dm.keyboard.press("w");
  await dragTo(dm, cell(dm, 0, 0), cell(dm, 0, 3));

  await coDm.keyboard.press("w");
  await expect(coDm.locator(".grid-cell.wall-cell")).toHaveCount(4);
});

test("turns follow initiative and sync", async ({ openDm, openPlayer }) => {
  const dm = await openDm();
  const player = await openPlayer();
  await generateGrid(dm, 5, 5);
  await addCharacter(dm, { name: "Aria", initiative: 12 });
  await addCharacter(dm, { name: "Orco", enemy: true, initiative: 18 });
  await dragTo(
    dm,
    dm.locator(".char-item", { hasText: "Aria" }),
    cell(dm, 1, 1),
  );
  await dragTo(
    dm,
    dm.locator(".char-item", { hasText: "Orco" }),
    cell(dm, 3, 3),
  );

  await dm.locator("#turn-start").click();
  await expect(dm.locator("#turn-display")).toHaveText("Orco");
  await expect(player.locator("#turn-display")).toHaveText("Orco");

  await dm.keyboard.press("n");
  await expect(player.locator("#turn-display")).toHaveText("Aria");
});

test("turns start at the top and pass on when their owner leaves", async ({
  openDm,
  openPlayer,
}) => {
  const dm = await openDm();
  const player = await openPlayer();
  await generateGrid(dm, 5, 8);
  const party = { Ana: 20, Bea: 15, Cid: 10 };
  for (const [i, [name, initiative]] of Object.entries(party).entries()) {
    await addCharacter(dm, { name, initiative });
    await dragTo(
      dm,
      dm.locator(".char-item", { hasText: name }),
      cell(dm, 1, 1 + 2 * i),
    );
  }

  // Nobody has the turn until the DM starts, and then it is the first one.
  await expect(dm.locator("#turn-display")).toHaveText("—");
  await expect(dm.locator("#turn-sub")).toHaveText("Listo para empezar");
  await dm.keyboard.press("n");
  await expect(dm.locator("#turn-display")).toHaveText("Ana");
  await expect(player.locator("#turn-display")).toHaveText("Ana");
  await dm.keyboard.press("n");
  await expect(player.locator("#turn-display")).toHaveText("Bea");

  // Bea leaves during her turn: Cid is next, on both screens.
  await cell(dm, 1, 3).locator(".token").click();
  await dm.locator("#token-menu-remove").click();
  await expect(dm.locator("#turn-display")).toHaveText("Cid");
  await expect(player.locator("#turn-display")).toHaveText("Cid");
});

test("typing an initiative survives changes made by others", async ({
  openDm,
  openPlayer,
}) => {
  const dm = await openDm();
  const player = await openPlayer();
  await generateGrid(dm, 5, 8);
  for (const name of ["Aria", "Bea", "Cid"]) await addCharacter(dm, { name });
  await dragTo(
    dm,
    dm.locator(".char-item", { hasText: "Aria" }),
    cell(dm, 1, 1),
  );
  const initiativeOf = (page, name = "Bea") =>
    page.locator(".char-item", { hasText: name }).locator(".char-initiative");

  await initiativeOf(player).click();
  await player.keyboard.type("1");
  // As when the player looks at another window for a moment.
  await initiativeOf(player).dispatchEvent("blur");
  // Not with the mouse: Firefox would make the DM's window the active one,
  // and in a game each of them has their own computer.
  await initiativeOf(dm, "Cid").evaluate((/** @type {any} */ el) => {
    el.value = "12";
    el.dispatchEvent(new Event("change"));
  });
  await expect(initiativeOf(player, "Cid")).toHaveValue("12");
  await player.keyboard.type("7");
  await player.keyboard.press("Enter");

  await expect(initiativeOf(dm)).toHaveValue("17");
  await expect(initiativeOf(player)).toHaveValue("17");
  await expect(initiativeOf(player)).not.toBeFocused();
  await expect(player.locator(".char-item .char-name")).toHaveText([
    "Aria",
    "Bea",
    "Cid",
  ]);
});

test("measuring shows the distance between two cells", async ({ openDm }) => {
  const dm = await openDm();
  await generateGrid(dm, 6, 6);
  await dm.keyboard.press("m");
  await cell(dm, 0, 0).click();
  await cell(dm, 0, 4).click();
  await expect(dm.locator("#measure-label")).toHaveText("4.0 casillas");
});
