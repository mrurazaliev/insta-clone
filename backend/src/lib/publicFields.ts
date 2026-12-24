// The fields of an account our code reads. Email and password hash are not among them (R-054).
export const publicFields = { id: true, username: true, locale: true, theme: true } as const;
