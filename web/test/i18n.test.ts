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

it('[003-AC35] no text says the name of the original', () => {
  for (const text of [...Object.values(en), ...Object.values(ru)]) expect(text).not.toMatch(/instagram|инстаграм/i);
});
