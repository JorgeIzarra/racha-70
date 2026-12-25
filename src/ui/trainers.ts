import type { Build } from '../engine/battle';

/** [archivo, nombre, píxeles vacíos bajo los pies] */
const TRAINERS = [
  ['acetrainer', 'El Entrenador Guay', 2], ['acetrainerf', 'La Entrenadora Guay', 2], ['artist', 'El Artista', 2], ['battlegirl', 'La Luchadora', 1], ['biker', 'El Motorista', 1],
  ['blackbelt', 'El Karateka', 1], ['cyclist', 'El Ciclista', 1], ['cyclistf', 'La Ciclista', 1], ['fisherman', 'El Pescador', 1], ['gentleman', 'El Caballero', 1],
  ['guitarist', 'La Guitarrista', 1], ['hiker', 'El Montañero', 0], ['lady', 'La Damisela', 1], ['lass', 'La Chica', 6], ['madame', 'La Señora', 2], ['maid', 'La Doncella', 7],
  ['parasollady', 'La Dama Parasol', 1], ['policeman', 'El Policía', 1], ['pokefan', 'El Pokéfan', 1], ['pokefanf', 'La Pokéfan', 1], ['pokemonbreeder', 'El Criapokémon', 1],
  ['pokemonbreederf', 'La Criapokémon', 1], ['pokemonranger', 'El Pokémon Ranger', 1], ['pokemonrangerf', 'La Pokémon Ranger', 1], ['psychic', 'El Psíquico', 1], ['psychicf', 'La Psíquica', 1],
  ['richboy', 'El Niño Bien', 1], ['schoolkid', 'El Colegial', 10], ['schoolkidf', 'La Colegiala', 1], ['scientist', 'El Científico', 1], ['veteran', 'El Veterano', 1],
  ['waiter', 'El Camarero', 1], ['waitress', 'La Camarera', 1], ['worker', 'El Obrero', 1], ['youngster', 'El Joven', 11],
] as const;

/** Rivales famosos, de menor a mayor rango: [archivo, nombre, píxeles vacíos, presentación] */
const LEADERS = [
  ['brock', 'Brock', 15, 'El Líder Brock'], ['misty', 'Misty', 3, 'La Líder Misty'], ['ltsurge', 'Lt. Surge', 0, 'El Líder Lt. Surge'], ['erika', 'Erika', 1, 'La Líder Erika'],
  ['janine', 'Sachiko', 6, 'La Líder Sachiko'], ['sabrina', 'Sabrina', 1, 'La Líder Sabrina'], ['blaine', 'Blaine', 0, 'El Líder Blaine'], ['blue', 'Azul', 1, 'El Líder Azul'],
  ['falkner', 'Pegaso', 10, 'El Líder Pegaso'], ['bugsy', 'Antón', 2, 'El Líder Antón'], ['whitney', 'Blanca', 6, 'La Líder Blanca'], ['morty', 'Morti', 0, 'El Líder Morti'],
  ['chuck', 'Aníbal', 1, 'El Líder Aníbal'], ['jasmine', 'Yasmina', 1, 'La Líder Yasmina'], ['pryce', 'Fredo', 1, 'El Líder Fredo'], ['clair', 'Débora', 1, 'La Líder Débora'],
  ['roark', 'Roco', 1, 'El Líder Roco'], ['gardenia', 'Gardenia', 1, 'La Líder Gardenia'], ['maylene', 'Brega', 1, 'La Líder Brega'], ['crasherwake', 'Mananti', 0, 'El Líder Mananti'],
  ['fantina', 'Fantina', 0, 'La Líder Fantina'], ['byron', 'Acerón', 0, 'El Líder Acerón'], ['candice', 'Inverna', 1, 'La Líder Inverna'], ['volkner', 'Lectro', 1, 'El Líder Lectro'],
] as const;
const ELITE = [
  ['will', 'Mento', 2, 'Mento, del Alto Mando,'], ['koga', 'Koga', 8, 'Koga, del Alto Mando,'], ['bruno', 'Bruno', 5, 'Bruno, del Alto Mando,'], ['karen', 'Karen', 0, 'Karen, del Alto Mando,'],
  ['aaron', 'Alecrán', 1, 'Alecrán, del Alto Mando,'], ['bertha', 'Gaia', 2, 'Gaia, del Alto Mando,'], ['flint', 'Fausto', 1, 'Fausto, del Alto Mando,'], ['lucian', 'Delos', 1, 'Delos, del Alto Mando,'],
] as const;
const CHAMPIONS = [['lance', 'Lance', 2, 'El Campeón Lance'], ['cynthia-gen4', 'Cintia', 0, 'La Campeona Cintia'], ['red', 'Rojo', 3, 'El legendario Rojo']] as const;

export type Trainer = { src: string; name: string; gap: number; title: string };
/**
 * Sale del equipo rival, que no cambia durante el combate: recargar no cambia de entrenador ni hace falta guardarlo.
 * Cada 5 victorias, cuando el rival se hace más fuerte (`streakTarget`), aparece uno famoso.
 */
export function trainerFor(foe: Build[], beaten: number): Trainer {
  const famous = beaten > 0 && beaten % 5 === 0;
  const list = !famous ? TRAINERS : beaten < 15 ? LEADERS : beaten < 25 ? ELITE : CHAMPIONS;
  const [file, name, gap, title = name] = list[foe.reduce((n, m) => (n * 31 + m.id) % 9973, 7) % list.length] as readonly [string, string, number, string?];
  return { src: `https://play.pokemonshowdown.com/sprites/trainers/${file}${famous ? '' : '-gen4'}.png`, name, gap, title };
}
