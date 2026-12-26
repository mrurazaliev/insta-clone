// What the demo people do with what the others publish. Everybody and everything here is invented.
// The order gives every comment and message its number, so new ones are added only at the end.

export type DemoComment = {
  author: string;
  text: string;
  likedBy?: string[];
  answers?: { author: string; text: string }[];
};

// what happens under one post or Reel
export type DemoResponse = {
  picture: string; // of the post, or the cover of the Reel
  likes: number;
  comments?: DemoComment[];
  repostedBy?: string[];
};

export type DemoMessage = {
  from: string;
  text?: string;
  post?: string; // the picture of a post or the cover of a Reel
  reaction?: string; // of the other person
};

export type DemoChat = {
  people: [string, string];
  hoursAgo: number; // the last message
  isUnread?: boolean; // the last message
  messages: DemoMessage[];
};

export const responses: DemoResponse[] = [
  // lena.dorogi
  {
    picture: 'post-0070.jpg',
    likes: 10,
    comments: [
      {
        author: 'tihiy.les',
        text: 'Ради такого стоит вставать',
        likedBy: ['lena.dorogi', 'nika.sad'],
        answers: [{ author: 'lena.dorogi', text: 'Вставать не пришлось, я и не ложилась' }],
      },
      { author: 'utro_s_kofe', text: 'А термос был?' },
    ],
    repostedBy: ['gorod_sverhu', 'nika.sad'],
  },
  { picture: 'post-0069.jpg', likes: 6, comments: [{ author: 'gorod_sverhu', text: 'Куда доехали в итоге?' }] },
  { picture: 'post-0062.jpg', likes: 8, comments: [{ author: 'polya_ryzhaya', text: 'Самые лучшие остановки всегда такие', likedBy: ['lena.dorogi'] }] },
  // mark_outside
  {
    picture: 'post-0079.jpg',
    likes: 7,
    comments: [
      {
        author: 'coastline.ada',
        text: 'It always does',
        likedBy: ['mark_outside', 'slow.meadow'],
        answers: [{ author: 'mark_outside', text: 'Next time I am asking the map for a refund' }],
      },
    ],
  },
  { picture: 'post-0066.jpg', likes: 4, comments: [{ author: 'slow.meadow', text: 'The grass agrees' }] },
  { picture: 'post-0067.jpg', likes: 5 },
  // tihiy.les
  {
    picture: 'post-0083.jpg',
    likes: 9,
    comments: [
      { author: 'nika.sad', text: 'Тишину прямо слышно', likedBy: ['tihiy.les', 'lena.dorogi', 'tikho.u.vody'] },
      { author: 'tikho.u.vody', text: 'Хочу туда на неделю' },
    ],
    repostedBy: ['lena.dorogi'],
  },
  {
    picture: 'post-0080.jpg',
    likes: 5,
    comments: [{ author: 'lena.dorogi', text: 'Четвёртый, наверное, снимал', answers: [{ author: 'tihiy.les', text: 'Четвёртый убежал' }] }],
  },
  { picture: 'post-0081.jpg', likes: 3 },
  // coastline.ada
  {
    picture: 'post-0077.jpg',
    likes: 8,
    comments: [
      { author: 'mark_outside', text: 'And then the whole way back', likedBy: ['coastline.ada'] },
      { author: 'sam.pixelated', text: 'Is there a bench at the end though' },
    ],
    repostedBy: ['slow.meadow'],
  },
  { picture: 'post-0092.jpg', likes: 6, comments: [{ author: 'bridge.and.brick', text: 'How many jars is it now?', answers: [{ author: 'coastline.ada', text: 'We do not count jars in this house' }] }] },
  { picture: 'post-0074.jpg', likes: 4 },
  { picture: 'post-0068.jpg', likes: 2, comments: [{ author: 'mark_outside', text: 'I can hear this picture' }] },
  // utro_s_kofe
  {
    picture: 'post-0063.jpg',
    likes: 7,
    comments: [{ author: 'nika.sad', text: 'Я считаю. Третья', likedBy: ['utro_s_kofe', 'polya_ryzhaya'], answers: [{ author: 'utro_s_kofe', text: 'Предательство' }] }],
  },
  { picture: 'post-0060.jpg', likes: 3, comments: [{ author: 'lena.dorogi', text: 'У меня такой порядок держится минут пять' }] },
  // nika.sad
  {
    picture: 'post-0082.jpg',
    likes: 9,
    comments: [
      { author: 'polya_ryzhaya', text: 'Дождались! Какая красивая', likedBy: ['nika.sad'] },
      { author: 'utro_s_kofe', text: 'Поздравляю всех причастных' },
    ],
    repostedBy: ['polya_ryzhaya'],
  },
  { picture: 'post-0075.jpg', likes: 6, comments: [{ author: 'tihiy.les', text: 'Осы довольны?', answers: [{ author: 'nika.sad', text: 'Осы просят добавки' }] }] },
  { picture: 'post-0090.jpg', likes: 2 },
  // bridge.and.brick
  { picture: 'post-0084.jpg', likes: 7, comments: [{ author: 'coastline.ada', text: 'Worth every minute of it', likedBy: ['bridge.and.brick'] }], repostedBy: ['gorod_sverhu'] },
  { picture: 'post-0078.jpg', likes: 3, comments: [{ author: 'slow.meadow', text: 'Maybe the door was shy' }] },
  // gorod_sverhu
  { picture: 'post-0061.jpg', likes: 8, comments: [{ author: 'lena.dorogi', text: 'А вниз тоже триста?', answers: [{ author: 'gorod_sverhu', text: 'Вниз шестьсот, я проверял' }] }] },
  { picture: 'post-0088.jpg', likes: 4 },
  // sam.pixelated
  { picture: 'post-0073.jpg', likes: 5, comments: [{ author: 'mark_outside', text: 'Best smell there is', likedBy: ['sam.pixelated'] }] },
  // polya_ryzhaya
  {
    picture: 'post-0076.jpg',
    likes: 10,
    comments: [
      { author: 'lena.dorogi', text: 'Обгонит любую машину', likedBy: ['polya_ryzhaya', 'nika.sad'] },
      { author: 'utro_s_kofe', text: 'А багажник для кофе есть?', answers: [{ author: 'polya_ryzhaya', text: 'Есть корзина, туда влезает термос' }] },
    ],
  },
  { picture: 'post-0085.jpg', likes: 4 },
  { picture: 'post-0071.jpg', likes: 7, comments: [{ author: 'nika.sad', text: 'Займите мне очередь на эти качели' }] },
  // slow.meadow
  { picture: 'post-0089.jpg', likes: 6, comments: [{ author: 'coastline.ada', text: 'The beetle has good taste', likedBy: ['slow.meadow', 'mark_outside'] }] },
  { picture: 'post-0072.jpg', likes: 3, comments: [{ author: 'bridge.and.brick', text: 'Still waiting for vol. 49', answers: [{ author: 'slow.meadow', text: 'It is growing' }] }] },
  { picture: 'post-0094.jpg', likes: 5 },
  // tikho.u.vody
  { picture: 'post-0087.jpg', likes: 4, comments: [{ author: 'tihiy.les', text: 'Подвинешься?', answers: [{ author: 'tikho.u.vody', text: 'Для тебя да' }] }] },
  { picture: 'post-0093.jpg', likes: 2, comments: [{ author: 'nika.sad', text: 'Умеет, подтверждаю' }] },
  // Reels
  {
    picture: 'reel-0201.jpg',
    likes: 9,
    comments: [
      { author: 'mark_outside', text: 'And I thought our river was fun', likedBy: ['coastline.ada'] },
      { author: 'sam.pixelated', text: 'Respawn point is just out of frame' },
    ],
    repostedBy: ['mark_outside', 'bridge.and.brick'],
  },
  {
    picture: 'reel-0202.jpg',
    likes: 8,
    comments: [
      { author: 'coastline.ada', text: 'Sounds like my family at dinner', likedBy: ['slow.meadow', 'mark_outside'], answers: [{ author: 'slow.meadow', text: 'And the same table manners' }] },
    ],
  },
  {
    picture: 'reel-0203.jpg',
    likes: 11,
    comments: [
      { author: 'nika.sad', text: 'Какой сосредоточенный!', likedBy: ['polya_ryzhaya'] },
      { author: 'utro_s_kofe', text: 'Я так же охраняю печенье' },
    ],
    repostedBy: ['utro_s_kofe', 'lena.dorogi'],
  },
];

// Nobody here is mentioned in a Story of the other: such a chat gets fresh messages by itself.
export const chats: DemoChat[] = [
  {
    people: ['lena.dorogi', 'polya_ryzhaya'],
    hoursAgo: 2,
    isUnread: true,
    messages: [
      { from: 'polya_ryzhaya', text: 'Лен, ты в субботу свободна?' },
      { from: 'lena.dorogi', text: 'Пока да. А что?' },
      { from: 'polya_ryzhaya', post: 'post-0076.jpg', text: 'Второй велосипед стоит без дела', reaction: '😂' },
      { from: 'lena.dorogi', text: 'Уговорила. Во сколько?' },
      { from: 'polya_ryzhaya', text: 'В восемь, пока не жарко' },
    ],
  },
  {
    people: ['utro_s_kofe', 'polya_ryzhaya'],
    hoursAgo: 20,
    messages: [
      { from: 'utro_s_kofe', post: 'reel-0203.jpg', text: 'Пересматриваю четвёртый раз', reaction: '❤️' },
      { from: 'polya_ryzhaya', text: 'Он бы тебе ни одного ореха не дал' },
      { from: 'utro_s_kofe', text: 'И правильно' },
    ],
  },
  {
    people: ['utro_s_kofe', 'nika.sad'],
    hoursAgo: 5,
    isUnread: true,
    messages: [
      { from: 'nika.sad', text: 'Яблоки нужны? У меня их ведро' },
      { from: 'utro_s_kofe', text: 'Нужны! С меня пирог' },
      { from: 'nika.sad', text: 'Тогда два ведра' },
    ],
  },
  {
    people: ['nika.sad', 'tihiy.les'],
    hoursAgo: 28,
    messages: [
      { from: 'nika.sad', text: 'Это где такой лес?' },
      { from: 'tihiy.les', text: 'Сразу за станцией, минут двадцать пешком', reaction: '👍' },
      { from: 'nika.sad', text: 'Спасибо, схожу на выходных' },
    ],
  },
  {
    people: ['tihiy.les', 'tikho.u.vody'],
    hoursAgo: 50,
    messages: [
      { from: 'tikho.u.vody', text: 'Скамейка сегодня свободна' },
      { from: 'tihiy.les', text: 'Иду' },
    ],
  },
  {
    people: ['tikho.u.vody', 'gorod_sverhu'],
    hoursAgo: 9,
    isUnread: true,
    messages: [
      { from: 'gorod_sverhu', post: 'post-0061.jpg', text: 'Твою скамейку отсюда почти видно' },
      { from: 'tikho.u.vody', text: 'Машу рукой', reaction: '👋' },
      { from: 'gorod_sverhu', text: 'Вижу!' },
    ],
  },
  {
    people: ['gorod_sverhu', 'lena.dorogi'],
    hoursAgo: 31,
    messages: [
      { from: 'lena.dorogi', post: 'post-0088.jpg', text: 'Стояли и смотрели или тоже ехали?' },
      { from: 'gorod_sverhu', text: 'Стояли. Сверху пробка очень красивая', reaction: '😂' },
    ],
  },
  {
    people: ['mark_outside', 'coastline.ada'],
    hoursAgo: 3,
    isUnread: true,
    messages: [
      { from: 'coastline.ada', text: 'Are you still doing the ridge on Sunday?' },
      { from: 'mark_outside', text: 'If the rain behaves' },
      { from: 'coastline.ada', post: 'reel-0201.jpg', text: 'Plan B', reaction: '😮' },
      { from: 'mark_outside', text: 'I am better at falling off mountains' },
    ],
  },
  {
    people: ['coastline.ada', 'bridge.and.brick'],
    hoursAgo: 26,
    messages: [
      { from: 'bridge.and.brick', post: 'post-0074.jpg', text: 'Which side is this from?' },
      { from: 'coastline.ada', text: 'The old ferry stop, go before sunset', reaction: '❤️' },
      { from: 'bridge.and.brick', text: 'Perfect, thank you' },
    ],
  },
  {
    people: ['bridge.and.brick', 'sam.pixelated'],
    hoursAgo: 44,
    messages: [
      { from: 'sam.pixelated', text: 'Your door photo would make a great level' },
      { from: 'bridge.and.brick', text: 'Only if you can never open it' },
      { from: 'sam.pixelated', text: 'Obviously', reaction: '😂' },
    ],
  },
  {
    people: ['sam.pixelated', 'slow.meadow'],
    hoursAgo: 7,
    isUnread: true,
    messages: [
      { from: 'slow.meadow', text: 'Did you win yesterday?' },
      { from: 'sam.pixelated', text: 'We do not talk about yesterday' },
      { from: 'slow.meadow', text: 'Come lie in the grass then' },
    ],
  },
  {
    people: ['slow.meadow', 'mark_outside'],
    hoursAgo: 70,
    messages: [
      { from: 'mark_outside', post: 'post-0072.jpg', text: 'Vol. 48 is the best one so far' },
      { from: 'slow.meadow', text: 'You say that every time', reaction: '❤️' },
    ],
  },
];
