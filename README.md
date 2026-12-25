# Racha 70

Simulador de combates Pokémon por turnos para el navegador, con los 493 Pokémon de las cuatro primeras generaciones, las reglas de la 4.ª y todos al nivel 70.

![Combate entre Infernape y Torterra con el menú de ataques abierto](docs/combate.png)

## Modos de juego

**Racha.** Recibes tres Pokémon al azar. Cada vez que ganas, puedes cambiar uno de los tuyos por uno del rival, tu equipo se cura y llega otro entrenador. El rival se hace más fuerte cada 5 victorias, y justo entonces te desafía alguien famoso:

| Victorias | Rival |
|---|---|
| 5 y 10 | Un líder de gimnasio de Kanto, Johto o Sinnoh |
| 15 y 20 | Un miembro del Alto Mando |
| 25, 30, 35… | Lance, Cintia o Rojo |

**Combate libre.** Eliges tus Pokémon y sus cuatro ataques, en combates de 1, 3 o 6 por equipo. El rival llega con un equipo al azar.

Las victorias, las rachas y el récord se guardan en el navegador. Si cierras a mitad de un combate, sigue donde lo dejaste.

| | |
|---|---|
| ![Pantalla de inicio con los dos modos de juego](docs/inicio.png) | ![La Campeona Cintia desafía al jugador](docs/rival-famoso.png) |
| Inicio | Rival famoso tras 25 victorias |
| ![Ficha de Starmie con sus stats y ataques](docs/ficha.png) | ![Pantalla para cambiar un Pokémon por otro del rival](docs/intercambio.png) |
| Ficha de cada Pokémon antes de cambiar | Intercambio tras ganar en Racha |

## Instalación

Necesitas [Node.js](https://nodejs.org) 22.12 o superior.

```bash
git clone https://github.com/JorgeIzarra/racha-70.git
cd racha-70
npm install
npm run dev
```

Abre `http://localhost:5183`. Hace falta conexión a internet, porque los sprites y los gritos no están incluidos en el proyecto.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca el juego en local |
| `npm test` | Pasa todas las pruebas |
| `npm run build` | Genera la versión para publicar en `dist/` |
| `npm run data` | Vuelve a generar `src/data/` desde PokeAPI; solo hace falta si cambias el script |

### Controles

Se juega con ratón, pantalla táctil o teclado: `1` a `4` atacan, `Esc` vuelve atrás e `Intro` o `Espacio` adelantan los mensajes.

## Reglas del combate

- **Stats:** nivel 70, con 31 IV, 0 EV y naturaleza neutra.
- **Daño:** fórmula de 4.ª generación, con ataque físico o especial según el movimiento, tipos, golpes críticos, clima, quemadura, Reflejo y Pantalla de Luz.
- **Turnos:** prioridad, velocidad, precisión, evasión, estados, púas y rocas, sustitutos y ataques de varios turnos.
- **Datos de la época:** tipos, stats y ataques son los de HeartGold y SoulSilver. Por eso no existe el tipo Hada y Clefairy es de tipo Normal.
- **Rival:** elige su ataque sin ver el tuyo. Valora el daño esperado, los estados y si le conviene cambiar.

### Lo que no incluye

- Habilidades y objetos.
- 82 ataques con efectos muy particulares, como Otra Vez o Canto Mortal. No aparecen en la lista de ningún Pokémon.
- Combates entre dos jugadores.

## Cómo está hecho

React 19, TypeScript y Vite, sin servidor. El resto es código propio: los escenarios y los efectos de los ataques se dibujan por código en un `canvas`.

```
scripts/build-data.mjs   Descarga PokeAPI y adapta los datos a la 4.ª generación
src/
  data/                  Pokémon, ataques y tipos ya generados
  engine/                Motor de combate, decisiones del rival y equipos al azar
  game.ts                Reglas de Racha y de Combate libre
  storage.ts             Guardado en el navegador
  ui/                    Pantallas, escenarios, efectos, entrenadores y ritmo
```

**El motor no conoce la interfaz.** `step(estado, elecciones)` devuelve el estado siguiente y la lista de lo ocurrido. El resultado se guarda antes de animarlo, y la pantalla solo reproduce esa lista. Así, recargar la página a mitad de una animación no cambia nada.

**La suerte está en el estado.** La semilla del azar forma parte de la partida, de modo que recargar tampoco sirve para repetir una tirada.

**PokeAPI se consulta una sola vez.** Los datos se descargan al preparar el proyecto, no al jugar.

### Pruebas

`npm test` comprueba stats y daños calculados a mano, usa uno por uno los 385 ataques que se pueden aprender, simula 2.550 combates completos y revisa las reglas de los dos modos.

## Créditos

- Datos, sprites y gritos: [PokeAPI](https://pokeapi.co).
- Sprites de entrenadores: [Pokémon Showdown](https://pokemonshowdown.com).
- Tipografía: Sofia Sans, de Lettersoup.

Proyecto de aficionado, sin ánimo de lucro y sin relación con Nintendo, Game Freak ni The Pokémon Company, que son los propietarios de Pokémon.
