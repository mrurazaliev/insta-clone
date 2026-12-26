import type { Shape } from '../src/lib/recreatePhoto.js';

// Everybody here is invented. The pictures and their authors: pictures/CREDITS.txt.

// All demo accounts on a developer's computer have this password. On the published site it is DEMO_PASSWORD.
export const password = 'demo-insta-clone';

export type DemoPost = { picture: string; shape: Shape; daysAgo: number; caption: string };

export type DemoReel = {
  cover: string;
  video: string;
  daysAgo: number;
  caption: string; // names the author of the video too
};

export type DemoStory = (DemoFileStory | DemoPostStory) & {
  seenBy: string[];
  likedBy: string[]; // some of those who have seen it
  comments: { author: string; text: string }[];
};

type DemoFileStory = {
  picture: string;
  video?: string; // then the picture is its first frame
  color: string; // behind the picture
  mention?: string;
  post?: undefined;
};

type DemoPostStory = {
  post: string; // the picture of a post of somebody else
};

export type DemoPerson = {
  username: string;
  name: string;
  bio: string;
  locale: 'en' | 'ru';
  avatar: string;
  follows: string[];
  posts: DemoPost[];
  reels: DemoReel[];
  stories: DemoStory[];
};

export const people: DemoPerson[] = [
  {
    username: 'lena.dorogi',
    name: 'Лена Дорогина',
    bio: 'Езжу туда, где кончается асфальт',
    locale: 'ru',
    avatar: 'post-0070.jpg',
    follows: ['mark_outside', 'tihiy.les', 'coastline.ada', 'utro_s_kofe', 'polya_ryzhaya', 'slow.meadow', 'bridge.and.brick'],
    posts: [
      { picture: 'post-0070.jpg', shape: 'portrait', daysAgo: 1, caption: 'Шесть утра, туман и ни одной машины' },
      { picture: 'post-0069.jpg', shape: 'square', daysAgo: 12, caption: 'Рельсы всегда знают, куда ехать' },
      { picture: 'post-0062.jpg', shape: 'landscape', daysAgo: 27, caption: 'Остановились на пять минут, остались до вечера' },
    ],
    reels: [],
    stories: [
      {
        picture: 'story-0095.jpg',
        color: '#3b2f3a',
        mention: 'tihiy.les',
        seenBy: ['mark_outside', 'tihiy.les', 'coastline.ada', 'utro_s_kofe', 'nika.sad'],
        likedBy: ['tihiy.les', 'nika.sad'],
        comments: [
          { author: 'tihiy.les', text: 'Это же наше дерево!' },
          { author: 'nika.sad', text: 'Какой туман, красота' },
        ],
      },
    ],
  },
  {
    username: 'mark_outside',
    name: 'Mark Ellery',
    bio: 'Mountains, mud and too many snacks',
    locale: 'en',
    avatar: 'post-0079.jpg',
    follows: ['lena.dorogi', 'tihiy.les', 'coastline.ada'],
    posts: [
      { picture: 'post-0079.jpg', shape: 'portrait', daysAgo: 2, caption: 'The path looked shorter on the map' },
      { picture: 'post-0066.jpg', shape: 'square', daysAgo: 9, caption: 'Rain in ten minutes. Worth it.' },
      { picture: 'post-0067.jpg', shape: 'portrait', daysAgo: 31, caption: 'Clouds doing all the work today' },
    ],
    reels: [],
    stories: [
      {
        picture: 'story-0103.jpg',
        color: '#c79a3c',
        seenBy: ['lena.dorogi', 'coastline.ada', 'polya_ryzhaya'],
        likedBy: ['lena.dorogi'],
        comments: [{ author: 'lena.dorogi', text: 'Вот это я понимаю, отдых' }],
      },
    ],
  },
  {
    username: 'tihiy.les',
    name: 'Тихий лес',
    bio: 'Снимаю деревья. Они не против',
    locale: 'ru',
    avatar: 'post-0080.jpg',
    follows: ['lena.dorogi', 'nika.sad', 'mark_outside'],
    posts: [
      { picture: 'post-0083.jpg', shape: 'landscape', daysAgo: 3, caption: 'Лес после заката' },
      { picture: 'post-0080.jpg', shape: 'landscape', daysAgo: 16, caption: 'Нашёл троих' },
      { picture: 'post-0081.jpg', shape: 'square', daysAgo: 35, caption: 'Зелёный коридор' },
    ],
    reels: [],
    stories: [
      {
        picture: 'story-0104.jpg',
        video: 'story-0104.mp4',
        color: '#e6dcae',
        seenBy: ['lena.dorogi', 'mark_outside'],
        likedBy: ['lena.dorogi'],
        comments: [{ author: 'lena.dorogi', text: 'И как, ловит?' }],
      },
    ],
  },
  {
    username: 'coastline.ada',
    name: 'Ada Whitlow',
    bio: 'Collecting shores, one at a time',
    locale: 'en',
    avatar: 'post-0077.jpg',
    follows: ['lena.dorogi', 'mark_outside', 'bridge.and.brick', 'slow.meadow'],
    posts: [
      { picture: 'post-0077.jpg', shape: 'landscape', daysAgo: 1, caption: 'Walk to the very end' },
      { picture: 'post-0092.jpg', shape: 'portrait', daysAgo: 7, caption: 'Pockets full of shells again' },
      { picture: 'post-0074.jpg', shape: 'landscape', daysAgo: 22, caption: 'The city from the quiet side' },
      { picture: 'post-0068.jpg', shape: 'landscape', daysAgo: 40, caption: 'Windy. Very windy.' },
    ],
    reels: [{ cover: 'reel-0201.jpg', video: 'reel-0201.mp4', daysAgo: 4, caption: 'Surfing in the middle of a city. Hannover, of all places\nVideo: Asio otus, CC BY-SA 3.0, Wikimedia Commons' }],
    stories: [
      {
        picture: 'story-0100.jpg',
        color: '#c9c3a3',
        seenBy: ['lena.dorogi', 'mark_outside', 'bridge.and.brick', 'sam.pixelated'],
        likedBy: ['lena.dorogi', 'mark_outside', 'sam.pixelated'],
        comments: [{ author: 'mark_outside', text: 'Save me a spot!' }],
      },
      {
        picture: 'story-0108.jpg',
        color: '#e8d3d0',
        seenBy: ['lena.dorogi', 'bridge.and.brick'],
        likedBy: ['bridge.and.brick'],
        comments: [],
      },
    ],
  },
  {
    username: 'utro_s_kofe',
    name: 'Утро с кофе',
    bio: 'Сначала кофе, потом всё остальное ☕',
    locale: 'ru',
    avatar: 'post-0063.jpg',
    follows: ['lena.dorogi', 'nika.sad', 'coastline.ada', 'polya_ryzhaya'],
    posts: [
      { picture: 'post-0063.jpg', shape: 'square', daysAgo: 4, caption: 'Вторая. Или третья, кто считает' },
      { picture: 'post-0060.jpg', shape: 'square', daysAgo: 19, caption: 'Стол до того, как начался рабочий день' },
    ],
    reels: [],
    stories: [
      {
        picture: 'story-0102.jpg',
        color: '#d98a2b',
        seenBy: ['lena.dorogi', 'nika.sad'],
        likedBy: ['nika.sad'],
        comments: [{ author: 'nika.sad', text: 'С куста вкуснее 😄' }],
      },
    ],
  },
  {
    username: 'nika.sad',
    name: 'Ника',
    bio: 'Сад, грядки и кот, который всё это копает',
    locale: 'ru',
    avatar: 'post-0082.jpg',
    follows: ['tihiy.les', 'utro_s_kofe', 'lena.dorogi', 'slow.meadow'],
    posts: [
      { picture: 'post-0082.jpg', shape: 'portrait', daysAgo: 5, caption: 'Зацвела!' },
      { picture: 'post-0075.jpg', shape: 'square', daysAgo: 14, caption: 'Урожай этого года.\nДелюсь с соседями и осами' },
      { picture: 'post-0090.jpg', shape: 'landscape', daysAgo: 29, caption: 'Забор, на котором всё сушится' },
    ],
    reels: [],
    stories: [
      {
        picture: 'story-0106.jpg',
        color: '#5b8fc4',
        seenBy: ['utro_s_kofe', 'tihiy.les', 'lena.dorogi'],
        likedBy: ['utro_s_kofe', 'lena.dorogi'],
        comments: [],
      },
      {
        post: 'post-0083.jpg',
        seenBy: ['tihiy.les', 'lena.dorogi', 'polya_ryzhaya'],
        likedBy: ['tihiy.les'],
        comments: [{ author: 'tihiy.les', text: 'Приятно, спасибо!' }],
      },
    ],
  },
  {
    username: 'bridge.and.brick',
    name: 'Tom Hadley',
    bio: 'Old doors, tall bridges',
    locale: 'en',
    avatar: 'post-0078.jpg',
    follows: ['coastline.ada', 'lena.dorogi', 'gorod_sverhu'],
    posts: [
      { picture: 'post-0084.jpg', shape: 'square', daysAgo: 6, caption: 'Waited an hour for the lights' },
      { picture: 'post-0078.jpg', shape: 'square', daysAgo: 18, caption: 'Nobody answered, but what a door' },
    ],
    reels: [],
    stories: [
      {
        picture: 'story-0101.jpg',
        color: '#7fb8ad',
        mention: 'gorod_sverhu',
        seenBy: ['coastline.ada', 'gorod_sverhu'],
        likedBy: ['gorod_sverhu'],
        comments: [{ author: 'gorod_sverhu', text: 'Мощно! Где это?' }],
      },
    ],
  },
  {
    username: 'gorod_sverhu',
    name: 'Город сверху',
    bio: 'Крыши, башни, смотровые площадки',
    locale: 'ru',
    avatar: 'post-0061.jpg',
    follows: ['bridge.and.brick', 'coastline.ada', 'lena.dorogi'],
    posts: [
      { picture: 'post-0061.jpg', shape: 'portrait', daysAgo: 8, caption: 'Триста ступенек, и вот он весь' },
      { picture: 'post-0088.jpg', shape: 'square', daysAgo: 24, caption: 'Пятница, шесть вечера' },
    ],
    reels: [],
    stories: [],
  },
  {
    username: 'sam.pixelated',
    name: 'Sam Orrin',
    bio: 'Games, baseball, naps',
    locale: 'en',
    avatar: 'story-0096.jpg',
    follows: ['coastline.ada', 'mark_outside'],
    posts: [{ picture: 'post-0073.jpg', shape: 'portrait', daysAgo: 10, caption: 'Still smells like summer' }],
    reels: [],
    stories: [
      {
        picture: 'story-0096.jpg',
        color: '#2b4a63',
        seenBy: ['mark_outside'],
        likedBy: [],
        comments: [{ author: 'mark_outside', text: 'One more round?' }],
      },
    ],
  },
  {
    username: 'polya_ryzhaya',
    name: 'Поля',
    bio: 'Деревня, велосипед, закаты',
    locale: 'ru',
    avatar: 'post-0076.jpg',
    follows: ['lena.dorogi', 'mark_outside', 'nika.sad', 'utro_s_kofe'],
    posts: [
      { picture: 'post-0076.jpg', shape: 'portrait', daysAgo: 2, caption: 'Мой транспорт на всё лето' },
      { picture: 'post-0085.jpg', shape: 'portrait', daysAgo: 21, caption: 'Последнее сено' },
      { picture: 'post-0071.jpg', shape: 'landscape', daysAgo: 37, caption: 'Качели с лучшим видом' },
    ],
    reels: [{ cover: 'reel-0203.jpg', video: 'reel-0203.mp4', daysAgo: 6, caption: 'Орех не отдам\nВидео: Grendelkhan, CC BY-SA 4.0, Wikimedia Commons' }],
    stories: [
      {
        picture: 'story-0099.jpg',
        color: '#6b6b6b',
        seenBy: ['lena.dorogi', 'nika.sad', 'utro_s_kofe'],
        likedBy: ['nika.sad'],
        comments: [],
      },
      {
        picture: 'story-0107.jpg',
        color: '#8a9a6a',
        seenBy: ['nika.sad'],
        likedBy: ['nika.sad'],
        comments: [{ author: 'nika.sad', text: 'Уже почти колосья' }],
      },
    ],
  },
  {
    username: 'slow.meadow',
    name: 'Iris Fenn',
    bio: 'Grass, mostly',
    locale: 'en',
    avatar: 'post-0089.jpg',
    follows: ['tihiy.les', 'nika.sad', 'coastline.ada', 'lena.dorogi'],
    posts: [
      { picture: 'post-0089.jpg', shape: 'portrait', daysAgo: 11, caption: 'Moon from the point of view of a beetle' },
      { picture: 'post-0072.jpg', shape: 'square', daysAgo: 26, caption: 'Grass, vol. 48' },
      { picture: 'post-0094.jpg', shape: 'square', daysAgo: 33, caption: 'Lay down for a minute. Two hours ago.' },
    ],
    reels: [{ cover: 'reel-0202.jpg', video: 'reel-0202.mp4', daysAgo: 9, caption: 'Everybody talks at once here\nVideo: Flickr 127662106@N04, CC BY-SA 2.0, Wikimedia Commons' }],
    stories: [
      {
        picture: 'story-0098.jpg',
        color: '#a87f5a',
        seenBy: [],
        likedBy: [],
        comments: [],
      },
    ],
  },
  {
    username: 'tikho.u.vody',
    name: 'Тихо у воды',
    bio: 'Скамейка, вода, никого',
    locale: 'ru',
    avatar: 'post-0087.jpg',
    follows: ['coastline.ada', 'tihiy.les'],
    posts: [
      { picture: 'post-0087.jpg', shape: 'landscape', daysAgo: 13, caption: 'Занято. Мной' },
      { picture: 'post-0093.jpg', shape: 'landscape', daysAgo: 38, caption: 'Болото тоже умеет быть красивым' },
    ],
    reels: [],
    stories: [],
  },
];
