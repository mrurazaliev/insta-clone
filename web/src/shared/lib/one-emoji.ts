// The server checks the same (chat.schema.ts). Built from a string: an old browser would not read a file with the flag `v`.
function build() {
  try {
    return new RegExp('^\\p{RGI_Emoji}$', 'v');
  } catch {
    return undefined;
  }
}
const oneEmoji = build();

// A browser that cannot check it leaves it to the server.
export const isOneEmoji = (text: string) => (oneEmoji ? oneEmoji.test(text) : text !== '');
