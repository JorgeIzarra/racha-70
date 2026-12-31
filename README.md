<div align="center">

<img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/363.gif" alt="Spheal" height="42">
<img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/471.gif" alt="Glaceon" height="68">
<img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/225.gif" alt="Delibird" height="62">
<img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/460.gif" alt="Abomasnow" height="92">
<img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/478.gif" alt="Froslass" height="72">
<img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/393.gif" alt="Piplup" height="48">

# Racha 70

**Tres Pokémon al azar. Un rival tras otro. ¿Hasta dónde llega tu racha?**

Un simulador de combates Pokémon para el navegador, con 649 Pokémon y las reglas de la 5.ª generación.

🎄 *Proyecto de Navidad de 2026* 🎄

<a href="https://jorgeizarra.github.io/racha-70/"><img src="docs/jugar.svg" alt="Jugar ahora" height="60"></a>

![React 19](https://img.shields.io/badge/React-19-149eca) ![TypeScript](https://img.shields.io/badge/TypeScript-3178c6) ![Vite](https://img.shields.io/badge/Vite-8-7a3fe0) ![Sin servidor](https://img.shields.io/badge/sin_servidor-2f7d4a)

<img src="docs/turno.gif" alt="Froslass derrota a Garchomp con Ventisca bajo una nevada y el rival saca a Delibird" width="820">

</div>

## 🎁 La historia

Hay quien pasa la Navidad viendo películas. Este proyecto nació esos días con una idea sencilla: elegir un equipo, elegir los ataques y pelear como en los juegos de siempre.

Después llegó la idea que le da nombre: ¿y si no eliges nada? Te toca un equipo al azar y, cada vez que ganas, puedes quedarte con un Pokémon del rival. Un combate más, un cambio más, y a ver cuánto aguantas.

## ⚔️ Elige cómo jugar

### 🔥 Racha

```mermaid
flowchart LR
    A[Te tocan 3 Pokémon al azar] --> B{Combate}
    B -- Ganas --> C[Cambia uno por otro del rival, o sigue igual]
    C --> D[Tu equipo se cura]
    D --> B
    B -- Pierdes --> E[Tu racha pasa al historial]
```

Cada 5 victorias los rivales se vuelven más fuertes, y el primero en recordártelo es alguien que ya conoces:

| 5 y 10 victorias | 15 y 20 victorias | 25, 30, 35… |
|:---:|:---:|:---:|
| <img src="https://play.pokemonshowdown.com/sprites/trainers/brock.png" alt="Brock"><img src="https://play.pokemonshowdown.com/sprites/trainers/misty.png" alt="Misty"><img src="https://play.pokemonshowdown.com/sprites/trainers/volkner.png" alt="Lectro"> | <img src="https://play.pokemonshowdown.com/sprites/trainers/karen.png" alt="Karen"><img src="https://play.pokemonshowdown.com/sprites/trainers/koga.png" alt="Koga"><img src="https://play.pokemonshowdown.com/sprites/trainers/flint.png" alt="Fausto"> | <img src="https://play.pokemonshowdown.com/sprites/trainers/lance.png" alt="Lance"><img src="https://play.pokemonshowdown.com/sprites/trainers/cynthia-gen4.png" alt="Cintia"><img src="https://play.pokemonshowdown.com/sprites/trainers/red.png" alt="Rojo"> |
| **Líderes de gimnasio**<br>de Kanto, Johto y Sinnoh | **Alto Mando** | **Lance, Cintia o Rojo** |

### 🎯 Combate libre

Aquí mandas tú: eliges tus Pokémon y sus cuatro ataques, y peleas 1 contra 1, 3 contra 3 o 6 contra 6. El rival llega con un equipo al azar, así que nunca sabes qué te espera.

### 🎵 Música original

Seis temas de 8 bits compuestos para el juego: uno para el inicio, dos que se alternan en los combates, uno para los rivales famosos, otro que suena desde que cae el último rival hasta que decides el intercambio y uno breve para las derrotas. El botón **Música** los apaga sin quitar los gritos.

## 📸 Un vistazo

| | |
|:---:|:---:|
| ![Pantalla de inicio con los dos modos de juego](docs/inicio.png)<br>**Dos modos, un nivel: el 70** | ![La Campeona Cintia desafía al jugador](docs/rival-famoso.png)<br>**25 victorias después, esta visita** |
| ![Ficha de Starmie con sus stats y ataques](docs/ficha.png)<br>**Mira la ficha antes de cambiar** | ![Pantalla para cambiar un Pokémon por otro del rival](docs/intercambio.png)<br>**¿Starmie por Gyarados? Tú decides** |

## 🎮 Juega

Lo más rápido es [jugar en el navegador](https://jorgeizarra.github.io/racha-70/), sin instalar nada. Tus victorias, tu récord y el combate a medias se guardan ahí mismo.

Para tenerlo en tu equipo necesitas [Node.js](https://nodejs.org) 22.12 o superior y conexión a internet, porque los sprites y los gritos se cargan al jugar.

```bash
git clone https://github.com/JorgeIzarra/racha-70.git
cd racha-70
npm install
npm run dev
```

Abre `http://localhost:5183` y a combatir.

| Tecla | Qué hace |
|:---:|---|
| `1` `2` `3` `4` | Atacar |
| `Esc` | Volver atrás |
| `Intro` o `Espacio` | Adelantar los mensajes |

También se juega con ratón y en el móvil.

## 📖 Las reglas

Cada ataque es de una de estas tres clases:

| | Clase | Qué usa |
|:---:|---|---|
| <img src="docs/fisico.svg" alt=""> | **Físico** | Tu Ataque contra su Defensa |
| <img src="docs/especial.svg" alt=""> | **Especial** | Tu Ataque Especial contra su Defensa Especial |
| <img src="docs/estado.svg" alt=""> | **Estado** | No golpea: duerme, envenena, cura, sube stats… |

- **Todos al nivel 70**, con 31 IV, 0 EV y naturaleza neutra. Nadie parte con ventaja de entrenamiento.
- **Daño de verdad:** fórmula de 5.ª generación, con tipos, golpes críticos, clima, quemaduras y pantallas.
- **Datos de Negro 2 y Blanco 2.** Cada Pokémon conserva además los ataques que aprendía en la 4.ª generación. El tipo Hada aún no existe, y Clefairy sigue siendo de tipo Normal.
- **Un rival que no hace trampas:** elige su ataque sin ver el tuyo.

> [!NOTE]
> No hay habilidades ni objetos, y faltan 91 ataques: los que solo sirven en combates dobles y otros de efecto muy particular, como Otra Vez o Canto Mortal.

## 🔧 Por dentro

<details>
<summary><b>Cómo está organizado</b></summary>

<br>

```
scripts/build-data.mjs   Descarga PokeAPI y adapta los datos a la 5.ª generación
scripts/music.js         Partitura y sintetizador de la música; music.html la graba
src/
  data/                  Pokémon, ataques y tipos ya generados
  engine/                Motor de combate, decisiones del rival y equipos al azar
  game.ts                Reglas de Racha y de Combate libre
  storage.ts             Guardado en el navegador
  ui/                    Pantallas, escenarios, efectos, entrenadores y ritmo
```

Los escenarios y los efectos de los ataques no son imágenes: se dibujan píxel a píxel por código en un `canvas`.

</details>

<details>
<summary><b>Por qué recargar la página no te salva de una derrota</b></summary>

<br>

El motor no sabe nada de la pantalla. `step(estado, elecciones)` calcula el turno entero y devuelve el estado siguiente con la lista de lo ocurrido. Ese resultado se guarda **antes** de animarlo; lo que ves después es solo la repetición.

La semilla del azar también viaja dentro de la partida, así que repetir la jugada da el mismo resultado.

</details>

<details>
<summary><b>Comandos y pruebas</b></summary>

<br>

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca el juego en local |
| `npm test` | Pasa todas las pruebas |
| `npm run build` | Genera la versión para publicar en `dist/` |
| `npm run data` | Vuelve a generar `src/data/` desde PokeAPI |

Cada cambio en `main` pasa las pruebas y se publica solo en GitHub Pages.

Las pruebas comparan stats y daños con valores calculados a mano, usan uno por uno los 468 ataques que se pueden aprender y simulan 2.550 combates completos.

</details>

## ❤️ Créditos

Creado por **[Jorge Izarra](https://github.com/JorgeIzarra)**: la idea, el modo Racha y la dirección del proyecto. Programado con la ayuda de Claude.

La música es original del proyecto: está escrita nota a nota en código y no usa melodías de los juegos.

Gracias a [PokeAPI](https://pokeapi.co) por los datos, los sprites y los gritos, a [Pokémon Showdown](https://pokemonshowdown.com) por los sprites de entrenadores y a Lettersoup por la tipografía Sofia Sans.

<sub>Proyecto de aficionado, sin ánimo de lucro y sin relación con Nintendo, Game Freak ni The Pokémon Company, propietarios de Pokémon.</sub>
