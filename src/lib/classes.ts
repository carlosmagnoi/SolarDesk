export const classes = (...lista: (string | false | null | undefined)[]) => lista.filter(Boolean).join(' ')
