import { describe, expect, it } from 'vitest';
import { en } from '@/shared/lib/i18n/en';
import { missingTexts } from '@/shared/lib/i18n/missing-texts';
import { ru } from '@/shared/lib/i18n/ru';

describe('[001-AC12] every text has an English and a Russian variant', () => {
  it('names a text that is absent or empty in one of the languages', () => {
    const problems = missingTexts({ en: { a: 'A', b: 'B', c: '' }, ru: { a: 'А', c: 'В', d: 'Г' } });

    expect(problems).toEqual(['ru: b', 'en: c', 'en: d']);
  });

  it('finds nothing missing in the real dictionaries', () => {
    expect(missingTexts({ en, ru })).toEqual([]);
  });
});

// spec 002, "Texts"
const specTexts = {
  'auth.loginField': ['Username or email', 'Имя пользователя или эл. почта'],
  'auth.email': ['Email', 'Эл. почта'],
  'auth.username': ['Username', 'Имя пользователя'],
  'auth.password': ['Password', 'Пароль'],
  'auth.showPassword': ['Show password', 'Показать пароль'],
  'auth.hidePassword': ['Hide password', 'Скрыть пароль'],
  'auth.login': ['Log in', 'Войти'],
  'auth.signUp': ['Sign up', 'Зарегистрироваться'],
  'auth.noAccount': ["Don't have an account?", 'Ещё нет аккаунта?'],
  'auth.haveAccount': ['Have an account?', 'Уже есть аккаунт?'],
  'error.required': ['Fill in this field', 'Заполните это поле'],
  'error.email': ['Enter an email like name@example.com', 'Введите почту в виде name@example.com'],
  'error.username': [
    "Up to 30 characters: Latin letters, numbers, periods and underscores. A period can't be first, last or doubled",
    'До 30 знаков: латинские буквы, цифры, точки и подчёркивания. Точка не может быть первой, последней или стоять дважды подряд',
  ],
  'error.passwordShort': ['At least 8 characters', 'Не меньше 8 знаков'],
  'error.passwordLong': ['No more than 128 characters', 'Не больше 128 знаков'],
  'error.emailTaken': ['An account with this email already exists', 'Аккаунт с этой почтой уже есть'],
  'error.usernameTaken': ['This username is taken', 'Это имя уже занято'],
  'error.wrongCredentials': ['Incorrect username, email or password', 'Неверное имя, почта или пароль'],
  'error.tooManyAttempts': ['Too many attempts. Try again in {minutes} min.', 'Слишком много попыток. Попробуйте через {minutes} мин.'],
  'error.tooManyRequests': ['Too many requests. Try again later.', 'Слишком много запросов. Попробуйте позже.'],
  'error.send': ["Couldn't send. Check your connection and try again.", 'Не удалось отправить. Проверьте интернет и попробуйте ещё раз.'],
  'error.save': ["Couldn't save. Try again.", 'Не удалось сохранить. Попробуйте ещё раз.'],
  'error.logout': ["Couldn't log out. Try again.", 'Не удалось выйти. Попробуйте ещё раз.'],
  'menu.more': ['More', 'Ещё'],
  'menu.logout': ['Log out', 'Выйти'],
} as const;

it('[002-AC71] every text of the spec is in both languages, word for word', () => {
  for (const [key, [english, russian]] of Object.entries(specTexts)) {
    expect([en[key as keyof typeof en], ru[key as keyof typeof ru]], key).toEqual([english, russian]);
  }
});

it('[003-AC11] the message about a waking server is in both languages, word for word', () => {
  expect(en).toMatchObject({ 'server.waking': 'The server is waking up. This usually takes about a minute.' });
  expect(ru).toMatchObject({ 'server.waking': 'Сервер просыпается. Обычно это занимает около минуты.' });
});

it('[003-AC40] the message about a lost connection is in both languages, word for word', () => {
  expect(en).toMatchObject({ 'error.connectionLost': "Connection lost. Try again when you're back online." });
  expect(ru).toMatchObject({ 'error.connectionLost': 'Соединение пропало. Попробуйте ещё раз, когда интернет вернётся.' });
});

// spec 005, "Texts" and "Time of a post"
const postTexts = {
  'create.heading': ['Create new', 'Создать новое'],
  'create.item': ['Post', 'Публикация'],
  'create.open': ['Create post', 'Создать публикацию'],
  'create.title': ['Create new post', 'Создание публикации'],
  'create.drop': ['Drag photos and videos here', 'Перетащите сюда фото и видео'],
  'create.select': ['Select from device', 'Выбрать на устройстве'],
  'create.next': ['Next', 'Далее'],
  'create.back': ['Back', 'Назад'],
  'create.share': ['Share', 'Опубликовать'],
  'create.add': ['Add more', 'Добавить ещё'],
  'create.remove': ['Remove photo', 'Убрать фото'],
  'create.earlier': ['Move earlier', 'Передвинуть раньше'],
  'create.later': ['Move later', 'Передвинуть позже'],
  'create.zoom': ['Zoom', 'Приближение'],
  'create.sending': ['Sharing… {n} of {total}', 'Публикуем… {n} из {total}'],
  'create.type': ['{file}: only JPEG, PNG and WebP photos work', '{file}: подойдут только фото JPEG, PNG и WebP'],
  'create.weight': ['{file}: the photo is over 10 MB', '{file}: фото больше 10 МБ'],
  'create.pixels': ['{file}: the photo is over 50 megapixels', '{file}: фото больше 50 мегапикселей'],
  'create.broken': ["{file}: couldn't open the photo", '{file}: не удалось открыть фото'],
  'create.tooMany': ['A post can have up to 30 photos and videos', 'В публикации может быть не больше 30 фото и видео'],
  'post.caption': ['Caption', 'Подпись'],
  'post.captionLong': ['No more than 2,200 characters', 'Не больше 2200 знаков'],
  'post.discard': ["Discard changes? If you leave, they won't be saved.", 'Сбросить изменения? Если уйти, они не сохранятся.'],
  'post.options': ['Post options', 'Действия с публикацией'],
  // the window changes more than the caption since 018
  'post.edit': ['Edit', 'Редактировать'],
  'post.goTo': ['Go to post', 'Перейти к публикации'],
  'post.copyLink': ['Copy link', 'Копировать ссылку'],
  'post.linkCopied': ['Link copied', 'Ссылка скопирована'],
  'post.linkNotCopied': ["Couldn't copy the link.", 'Не удалось скопировать ссылку.'],
  'post.emoji': ['Emoji', 'Эмодзи'],
  'look.filters': ['Filters', 'Фильтры'],
  'look.settings': ['Adjust', 'Настройки'],
  'look.reset': ['Reset', 'Сбросить'],
  'post.edited': ['Edited', 'Отредактировано'],
  'post.ai': ['AI content', 'ИИ-контент'],
  'post.aiHint': [
    'Turn this on if the post was made or greatly changed with AI.',
    'Включите, если публикация сделана или сильно изменена с помощью ИИ.',
  ],
  'post.alt': ['Alt text', 'Альтернативный текст'],
  'post.altHint': ["Describe the photo for people who can't see it.", 'Опишите фото для тех, кто его не видит.'],
  'post.save': ['Save', 'Сохранить'],
  'post.deleteQuestion': [
    "Delete post? It will disappear from the site. You can't restore it yet.",
    'Удалить публикацию? Она исчезнет с сайта. Вернуть её пока нельзя.',
  ],
  'post.deleteFailed': ["Couldn't delete. Try again.", 'Не удалось удалить. Попробуйте ещё раз.'],
  'post.unavailable': ['Post unavailable', 'Публикация недоступна'],
  'post.more': ['more', 'ещё'],
  'post.previousPhoto': ['Previous photo', 'Предыдущее фото'],
  'post.nextPhoto': ['Next photo', 'Следующее фото'],
  'post.photo': ['Photo {n} of {total} by {username}', 'Фото {n} из {total}, автор {username}'],
  'post.photoFailed': ["Couldn't load the photo", 'Не удалось загрузить фото'],
  'feed.end': ["You're all caught up", 'Вы посмотрели все публикации'],
  'empty.home.text': ['New posts will show up here. Share the first one.', 'Здесь появятся новые публикации. Выложите первую.'],
  'action.cancel': ['Cancel', 'Отмена'],
  'action.discard': ['Discard', 'Сбросить'],
  'action.delete': ['Delete', 'Удалить'],
  'time.now': ['just now', 'только что'],
  'time.minutes': ['{n}m', '{n} мин.'],
  'time.hours': ['{n}h', '{n} ч.'],
  'time.days': ['{n}d', '{n} дн.'],
} as const;

it('[005-AC68] every text about posts is in both languages, word for word', () => {
  for (const [key, [english, russian]] of Object.entries(postTexts)) {
    expect([en[key as keyof typeof en], ru[key as keyof typeof ru]], key).toEqual([english, russian]);
  }
});

// spec 010, "Texts": those of other features are there too
const storyTexts = {
  'tray.own': ['Your story', 'Ваша Story'],
  'tray.create': ['Create story', 'Создать Story'],
  'tray.author': ["{username}'s stories", 'Stories автора {username}'],
  'tray.label': ['Stories', 'Stories'],
  'tray.failed': ["Couldn't load stories", 'Не удалось загрузить Stories'],
  'newStory.title': ['New story', 'Новая Story'],
  'newStory.drop': ['Drag a photo or video here', 'Перетащите сюда фото или видео'],
  'create.select': ['Select from device', 'Выбрать на устройстве'],
  'newStory.another': ['Another file', 'Другой файл'],
  'newStory.mention': ['Mention', 'Упомянуть'],
  'newStory.unmention': ['Remove @{username}', 'Убрать @{username}'],
  'create.share': ['Share', 'Опубликовать'],
  'auth.username': ['Username', 'Имя пользователя'],
  'newStory.nobody': ['No such username', 'Такого имени нет'],
  'newStory.tooManyMentions': ['No more than 10 mentions', 'Не больше 10 упоминаний'],
  'newStory.type': [
    '{file}: JPEG, PNG, WebP photos and MP4, MOV, WebM videos work',
    '{file}: подойдут фото JPEG, PNG, WebP и видео MP4, MOV, WebM',
  ],
  'newStory.weight': ['{file}: the photo is over 10 MB', '{file}: фото больше 10 МБ'],
  'newStory.pixels': ['{file}: the photo is over 50 megapixels', '{file}: фото больше 50 мегапикселей'],
  'newStory.videoWeight': ['{file}: the video is over 200 MB', '{file}: видео больше 200 МБ'],
  'newStory.videoLength': ['{file}: the video is longer than 60 seconds', '{file}: видео длиннее 60 секунд'],
  'newStory.broken': ["{file}: couldn't open the file", '{file}: не удалось открыть'],
  'newStory.oneFile': ['A story has one photo or video. We took the first one.', 'В одной Story одно фото или видео. Мы взяли первое.'],
  'newStory.noVideo': [
    "This browser can't prepare videos. Update it or choose a photo.",
    'Этот браузер не может подготовить видео. Обновите его или выберите фото.',
  ],
  'newStory.noSound': [
    "This browser can't prepare the sound. The story will have no sound.",
    'Этот браузер не может подготовить звук. Story будет без звука.',
  ],
  'newStory.preparing': ['Preparing video… {n}%', 'Готовим видео… {n}%'],
  'newStory.notPrepared': [
    "Couldn't prepare the video. Try again or choose another one.",
    'Не удалось подготовить видео. Попробуйте ещё раз или выберите другое.',
  ],
  'newStory.sending': ['Sharing…', 'Публикуем…'],
  'story.previous': ['Previous', 'Предыдущая'],
  'story.next': ['Next', 'Следующая'],
  'story.pause': ['Pause', 'Пауза'],
  'story.play': ['Play', 'Продолжить'],
  'story.unmute': ['Unmute', 'Включить звук'],
  'story.mute': ['Mute', 'Выключить звук'],
  'action.close': ['Close', 'Закрыть'],
  'story.like': ['Like', 'Нравится'],
  'story.unlike': ['Unlike', 'Больше не нравится'],
  'story.seen': ['Seen by {n}', 'Посмотрели: {n}'],
  'story.likes': ['Likes: {n}', 'Нравится: {n}'],
  'story.noViews': ['No views yet', 'Пока никто не посмотрел'],
  'story.options': ['Story options', 'Действия со Story'],
  'story.deleteQuestion': ["Delete story? You can't undo this.", 'Удалить Story? Вернуть её будет нельзя.'],
  'story.unavailable': ['Story unavailable', 'Story недоступна'],
  'story.failed': ["Couldn't load the story", 'Не удалось загрузить Story'],
  'story.photo': ['Photo by {username}', 'Фото автора {username}'],
  'story.video': ['Video by {username}', 'Видео автора {username}'],
  'comment.count': ['Comments: {n}', 'Комментарии: {n}'],
  'comment.field': ['Add a comment', 'Добавьте комментарий'],
  'comment.send': ['Send', 'Отправить'],
  'comment.none': ['No comments yet. Write the first one.', 'Комментариев пока нет. Напишите первый.'],
  'comment.long': ['No more than 2,200 characters', 'Не больше 2200 знаков'],
  'comment.delete': ['Delete comment', 'Удалить комментарий'],
  'comment.deleteQuestion': ['Delete comment?', 'Удалить комментарий?'],
} as const;

it('[010-AC103] every text about Stories is in both languages, word for word', () => {
  for (const [key, [english, russian]] of Object.entries(storyTexts)) {
    expect([en[key as keyof typeof en], ru[key as keyof typeof ru]], key).toEqual([english, russian]);
  }
});

it('[003-AC35] no text says the name of the original', () => {
  for (const text of [...Object.values(en), ...Object.values(ru)]) expect(text).not.toMatch(/instagram|инстаграм/i);
});
