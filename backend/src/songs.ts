export type Song = { id: string; title: string; author: string; seconds: number };

// The melodies for notes, all with a free licence; the files lie in web/public/music (037, D5).
export const songs: Song[] = [];

export const findSong = (id: string | null | undefined) => songs.find((song) => song.id === id) ?? null;
