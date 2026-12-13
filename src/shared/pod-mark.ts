/**
 * WebPod's mark for in-page UI: the puzzle piece with a face from
 * assets/icon.svg, without the square behind it. The piece takes
 * currentColor; `face` colours the eyes and smile.
 */
export const podMark = (face: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="13 6 112 112"><path fill="currentColor" d="M20 46Q20 33 33 33H46C49 33 49 31 48 28C43 7 78 7 73 28C72 31 72 33 75 33H87Q99 33 99 45V55C99 58 101 58 104 57C124 52 124 86 104 81C101 80 99 80 99 83V94Q99 107 86 107H33Q20 107 20 94Z"/><g transform="translate(60 70) rotate(-7) scale(1.1)" fill="${face}"><path d="M-23 -2A7.6 7.6 0 1 1 -9 -6Q-8 -4 -11 -4Q-16 -4 -21 -1Q-23 0 -23 -2ZM23 -2A7.6 7.6 0 1 0 9 -6Q8 -4 11 -4Q16 -4 21 -1Q23 0 23 -2ZM-5 7H5A5 5 0 0 1 -5 7Z"/></g></svg>`;
