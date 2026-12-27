# Changelog

Todos los cambios relevantes de este proyecto se documentan en este fichero.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [1.6.3] - 2026-12-27

### Corregido

- En pantallas táctiles con Brave, deslizar el dedo hacia la derecha sobre el panel lateral ya no vuelve a la página anterior ni saca de la partida.

## [1.6.2] - 2026-12-27

### Corregido

- Los turnos empiezan por el primero de la iniciativa: el máster lo veía como turno actual antes de empezar y, al pulsar `N`, se lo saltaba. Si se quita la ficha que tiene el turno, pasa a la siguiente en vez de volver al principio.
- Un mapa o una partida demasiado grandes para el servidor avisan al cargarlos. Antes el mapa se veía en la pantalla del máster, pero no llegaba a los jugadores. El máximo de un mapa son unos 12 MB y se cambia con `MAX_PAYLOAD_MB`.
- `D` quita solo la ficha que está bajo el ratón: antes podía borrar otra que un jugador acababa de mover.
- Al perder la conexión aparece un aviso hasta que vuelve, y lo que se cambie mientras tanto se deshace al reconectar. Antes esos cambios llegaban al servidor, pero la pantalla del máster volvía a lo anterior y dejaba de coincidir con la partida.
- Un jugador ya no pierde la iniciativa que está escribiendo cuando otro cambia algo en la partida o al mirar otra ventana.
- En Firefox ya se puede escribir la iniciativa en la lista de personajes. Al pulsar en el campo, el clic caía en sus flechas: sumaba 1 y no dejaba escribir.
- Al generar una cuadrícula más pequeña, una criatura grande que ya no cabe entera se quita también de la pantalla del máster, no solo de la de los jugadores.
- Tras _Limpiar todo_, los jugadores ya no siguen viendo «Turno enemigo».

### Cambiado

- Todas las dependencias están en su última versión compatible, también las que usan por dentro Socket.IO y Express.

### Seguridad

- El servidor asigna los ids de las fichas en orden. Un cliente manipulado de la red podía agotarlos: no se podían colocar más fichas y, al reiniciar, el guardado automático no era válido y la partida empezaba de cero.

## [1.6.1] - 2026-12-08

### Seguridad

- Socket.IO usa engine.io 6.6.13 y ws 8.23.1, que corrigen tres fallos de denegación de servicio ([GHSA-v775-f652-7rv6](https://github.com/advisories/GHSA-v775-f652-7rv6), [GHSA-c8pq-854x-25q2](https://github.com/advisories/GHSA-c8pq-854x-25q2), [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)): un cliente de la red podía tumbar el servidor.
- Corregidas también las vulnerabilidades de cross-spawn y minimatch en las herramientas de desarrollo (ESLint 10.16). Ya no hace falta forzar la versión de minimatch.

## [1.6.0] - 2026-11-24

### Añadido

- Puntos de golpe y estados en las fichas. Cada ficha puede tener PG máximos; desde su menú se aplica daño o curación y se marcan estados (los de D&D 5e y concentración). Una barra bajo la ficha muestra la vida, y a 0 PG la ficha queda apagada sin salir del mapa ni del turno.
- Los jugadores llevan la vida y los estados de sus aliados. De los enemigos solo ven sus estados y si están ilesos, heridos, malheridos o caídos: el servidor nunca les envía los PG exactos.
- Criaturas grandes: al crear una ficha se elige su tamaño (1×1, 2×2, 3×3 o 4×4 casillas) y el máster puede cambiarlo desde su menú. La ficha se centra en la casilla donde se suelta y nunca sale de la cuadrícula; un aliado grande ve desde todas sus casillas, y un enemigo grande aparece en cuanto se ve cualquiera de las suyas.
- La interfaz está en español, inglés y catalán. Cada dispositivo usa el idioma de su navegador y se puede cambiar con el selector al pie del panel lateral; la elección se recuerda.
- Roadmap y capturas en el README. `pnpm screenshots` las regenera con un mapa y unas fichas de ejemplo dibujados por el propio script.

### Cambiado

- El editor de fichas ya no ofrece la clase Evocador. Las fichas ya creadas con su color no cambian.

### Corregido

- El selector de tamaño del menú de ficha cortaba el texto.

## [1.5.0] - 2026-11-14

### Añadido

- Guardado automático: el servidor guarda la partida en `data/partida.json` (o en `SAVE_FILE`) cada pocos segundos y al cerrarse, y la recupera al arrancar. Una partida guardada dañada se aparta como `.bak` y se empieza de cero.

### Corregido

- `launcher.bat` no podía instalar las dependencias desde el código con Node 26, que ya no incluye Corepack. Ahora usa `npx` con la versión de pnpm fijada en `package.json`.

## [1.4.0] - 2026-10-31

### Cambiado

- **Requiere Node.js 26**, la versión LTS actual (soporte hasta abril de 2029). `launcher.bat` avisa si tienes una anterior.

### Corregido

- Si un jugador cerraba la pestaña justo al conectarse, el máster podía seguir viéndolo conectado. Ahora el navegador se conecta directamente por WebSocket.

## [1.3.0] - 2026-10-28

### Añadido

- Tests de propiedades con fast-check: secuencias aleatorias de eventos de máster y jugadores comprueban que un evento rechazado no cambia nada, que el estado es coherente, que los jugadores solo tocan a sus aliados y que nunca reciben enemigos ocultos.
- Límite de eventos por conexión: si un cliente envía demasiados de golpe (un jugador o una pestaña en bucle), el servidor los ignora sin procesarlos y le reenvía el estado al cabo de 2 s. Importar una lista de fichas completa sigue cabiendo en el margen.
- Los tests E2E se ejecutan también en Firefox y en Safari (WebKit) de iPad, gestos táctiles incluidos.
- Las releases incluyen las atestaciones de procedencia y SBOM como bundles de Sigstore (`.intoto.jsonl`).

### Corregido

- Si dos másters añadían a la vez un personaje o una ficha, podían quedar dos con el mismo id y la ficha de un enemigo mostrarse a los jugadores como aliada. El servidor rechaza el repetido y reenvía el estado a quien lo envió.
- El servidor descarta las fichas fuera de la cuadrícula, de personajes que no existen o repetidas al cargar una partida o generar la cuadrícula, y al reducir la cuadrícula se quitan las fichas que quedan fuera.

## [1.2.0] - 2026-10-27

### Añadido

- **Roles de máster y jugador.** Al arrancar, el servidor muestra un enlace de máster con una clave secreta (`launcher.bat` lo abre directamente); el resto de dispositivos entran como jugadores.
- Los jugadores ven la niebla opaca, mueven solo a su compañía, editan su iniciativa y miden; el mapa, las paredes, la niebla, los enemigos y los turnos son del máster.
- El servidor calcula la niebla y no envía a los jugadores los enemigos ocultos, su iniciativa ni las paredes.
- El máster ve la niebla semitransparente, qué enemigos no ven los jugadores, cuántos jugadores hay conectados y puede centrar a todos en su vista.
- Tests E2E con Playwright: dos jugadores en la misma partida (cuadrícula, fichas, paredes, turnos y medición), gestos táctiles y comprobaciones de accesibilidad con axe.
- Cobertura de los tests unitarios con umbral mínimo y comprobación de tipos con TypeScript sobre el JavaScript existente.
- La CI se divide en trabajos paralelos: lint, formato y tipos; tests unitarios y cobertura; tests E2E; auditoría de dependencias.
- CodeQL como workflow propio, en `main`, `develop` y sus PRs.
- Check del formato de commits y del título de cada PR.
- OpenSSF Scorecard con badge en el README.
- Releases automáticas al subir un tag `v*`: notas desde el CHANGELOG, zip listo para usar con las dependencias incluidas, SBOM (CycloneDX), sumas SHA-256 y atestaciones firmadas de procedencia y SBOM.
- Política de seguridad (`SECURITY.md`) con reporte privado de vulnerabilidades, formularios para reportar errores y proponer funcionalidades, plantilla de PR con checklist y `CODEOWNERS`.

### Cambiado

- Cada dispositivo tiene su propio zoom y encuadre (antes se compartían entre todos).

### Corregido

- El texto secundario tenía un contraste insuficiente (WCAG AA).

### Seguridad

- Los workflows tienen permisos mínimos por trabajo, tiempo máximo, cancelan ejecuciones repetidas de un PR, usan una imagen de Ubuntu fija y registran sus conexiones de red con Harden-Runner.

## [1.1.0] - 2026-10-26

### Cambiado

- **Requiere Node.js 24 (LTS) o superior** (antes, 20). La versión está fijada en `.nvmrc` y `launcher.bat` avisa si el Node instalado es anterior.
- pnpm 12 (antes, 9). Su configuración pasa de `.npmrc` a `pnpm-workspace.yaml`.
- Dependencias actualizadas a sus últimas versiones mayores: Express 5, Zod 4, ESLint 10, Vitest 5, globals 17 y eslint-config-prettier 10.
- La CI se ejecuta solo con Node 24 e incluye `pnpm audit`.
- Nueva interfaz con estilo oscuro fantasía: paleta piedra y oro, tipografía Cinzel e iconos.
- Panel lateral dividido en _Preparar_ (mapa, cuadrícula, paredes, archivos) y _Partida_ (turno actual, compañía y enemigos).
- Herramientas exclusivas en una barra lateral (mover, medir, revelar niebla, paredes) con atajos `V`, `M`, `F`, `W` y `Esc`.
- La niebla se dibuja en canvas con bordes suaves, transiciones animadas y un halo de antorcha alrededor de los aliados.
- Las paredes se pintan arrastrando (y se borran con `Mayús`).
- Editor de fichas rediseñado: elección de imagen dentro del propio editor, colores de clase en muestras y selector aliado/enemigo.
- La iniciativa se edita directamente en la lista o en el menú de cada ficha, sin ventanas del navegador.
- Avisos y confirmaciones propios en lugar de `alert()` y `confirm()`.
- Barra de iniciativa flotante y controles de zoom en pantalla.

### Añadido

- Menú de ficha al hacer clic: iniciativa, visión y quitar del mapa.
- Atajo `N` para pasar al siguiente turno, y aviso «Turno de…» en todos los dispositivos.
- Las fichas que no están en el mapa aparecen atenuadas en la lista.
- Soporte táctil para tablets y móviles: arrastrar fichas con el dedo (mantener pulsada en la lista para sacarlas), pintar paredes, desplazar el mapa y pellizcar para hacer zoom.

### Corregido

- La regla de medición se desplazaba al medir con el mapa ampliado.

### Seguridad

- Corregidas las 22 vulnerabilidades conocidas en dependencias (4 críticas, 5 altas), heredadas de Express 4 y Vitest 2.
- pnpm no instala versiones publicadas hace menos de 3 días (`minimumReleaseAge`) ni subdependencias desde git o URLs.
- Las GitHub Actions están fijadas por SHA de commit.
- Revisión de dependencias en cada PR: falla si se añade una con vulnerabilidades conocidas.
- Dependabot propone cada semana, contra `develop`, las actualizaciones de dependencias y de Actions, con 3 días de espera.

## [1.0.0] - 2026-10-22

Primera versión estable.

### Añadido

- Mapa con cuadrícula configurable y ajuste automático a celdas cuadradas.
- Editor de fichas circulares con color de borde por clase.
- Niebla de guerra con visión por personaje, paredes que bloquean la visión y revelado manual.
- Iniciativa y control de turnos.
- Medición de distancias entre casillas.
- Guardar/cargar partidas (`.dndmap`) y exportar/importar personajes (`.dndchars`).
- Sincronización multijugador en tiempo real con Socket.IO.
- Tests (Vitest), ESLint, Prettier e integración continua en GitHub Actions.

### Seguridad

- El servidor valida cada mensaje WebSocket (tipos, rangos y tamaño de la cuadrícula) y descarta los no válidos en lugar de caerse.
- Los nombres de personaje ya no se insertan como HTML (XSS).
- Solo se aceptan imágenes `data:image/…` para mapas y fichas.
- El servidor solo sirve la carpeta `public/` y envía cabeceras de seguridad (CSP, `nosniff`).
- Tamaño máximo de mensaje reducido de 50 MB a 16 MB (configurable con `MAX_PAYLOAD_MB`).

### Corregido

- «Limpiar todo» no borraba las paredes en el servidor.
- Una iniciativa de 0 se guardaba como «sin iniciativa».
- Ocultar de nuevo una celda revelada se propagaba a los demás como «revelada».
- Cargar una partida o importar personajes no se sincronizaba con los demás jugadores.
- El zoom saltaba al llegar a los límites.

[Sin publicar]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.6.3...HEAD
[1.6.3]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.6.2...v1.6.3
[1.6.2]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/AlexandreColl/DnDMapBattle/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/AlexandreColl/DnDMapBattle/releases/tag/v1.0.0
