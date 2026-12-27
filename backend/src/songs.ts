export type Song = { id: string; title: string; author: string; seconds: number };

const macLeod = 'Kevin MacLeod';
const ende = 'Sascha Ende';
// every file is a piece of this length, made for the notes
const seconds = 30;

// The melodies for notes, all under CC BY. The file of each is web/public/music/<id>.m4a, whose they are and where
// they come from stands beside them in CREDITS.txt (037, D5).
export const songs: Song[] = [
  { id: 'amazing-plan', title: 'Amazing Plan', author: macLeod, seconds },
  { id: 'bright-new-day', title: 'Bright New Day', author: ende, seconds },
  { id: 'carefree', title: 'Carefree', author: macLeod, seconds },
  { id: 'clap-along-with-me', title: 'Clap Along With Me', author: ende, seconds },
  { id: 'electro-cabello', title: 'Electro Cabello', author: macLeod, seconds },
  { id: 'everybody-up', title: 'Everybody Up', author: ende, seconds },
  { id: 'happy-ukulele', title: 'Happy Ukulele', author: 'Jason Shaw', seconds },
  { id: 'hyperfun', title: 'Hyperfun', author: macLeod, seconds },
  { id: 'meatball-parade', title: 'Meatball Parade', author: macLeod, seconds },
  { id: 'merry-go', title: 'Merry Go', author: macLeod, seconds },
  { id: 'organic-grunge', title: 'Organic Grunge', author: macLeod, seconds },
  { id: 'rainbows', title: 'Rainbows', author: macLeod, seconds },
  { id: 'retrofuture-dirty', title: 'RetroFuture Dirty', author: macLeod, seconds },
  { id: 'slow-ska-game-loop', title: 'Slow Ska Game Loop', author: macLeod, seconds },
  { id: 'tropical-island-house', title: 'Tropical Island House', author: ende, seconds },
];

export const findSong = (id: string | null | undefined) => songs.find((song) => song.id === id) ?? null;
