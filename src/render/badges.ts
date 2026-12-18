/** A town that has been raided supplies nobody until it is repaired. 64x64, drawn 14 to 24 pixels wide beside its strength bar. */
export const RAIDED = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="raided-rim" x2=".45" y2="1">
      <stop stop-color="#fff2ac"/><stop offset=".5" stop-color="#ec9f48"/><stop offset="1" stop-color="#934321"/>
    </linearGradient>
    <linearGradient id="raided-red" x2=".35" y2="1">
      <stop stop-color="#ff5940"/><stop offset=".55" stop-color="#bf231b"/><stop offset="1" stop-color="#730f19"/>
    </linearGradient>
  </defs>
  <circle cx="32" cy="32" r="29.5" fill="url(#raided-rim)" stroke="#2e110c" stroke-width="5"/>
  <circle cx="32" cy="32" r="23" fill="url(#raided-red)" stroke="#681b0d" stroke-width="2"/>
  <path fill="#ff9771" d="M13 28Q15 16 26 13Q18 18 13 28"/>
  <path fill="#fffde1" stroke="#791508" stroke-width="2" d="M26.5 12H37.5V26.5H52V37.5H37.5V52H26.5V37.5H12V26.5H26.5Z"/>
  <path fill="#2e0d0c" d="M47 4L22 36L32 35L10 55L19 61L43 28L33 29L55 10Z"/>
  <path fill="#ffbf61" d="M47 5L22 36L26 34L44 12ZM32 35L10 55L15 53Z"/>
</svg>`;
/** Where on the strength bar supply returns. 16x40, drawn about 6 by 15 pixels, standing over the bar. */
export const REPAIRED_TO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 40">
  <path fill="#301b0c" d="M0 0H16V8L12 14V27L15 32V40H1V32L4 27V14L0 8Z"/>
  <path fill="#ffce49" d="M2.5 2.5H13.5V7L10 12V28L12.5 33V37.5H3.5V33L6 28V12L2.5 7Z"/>
  <path fill="#fffbd0" d="M3 3H13L7 10L3 7ZM6 12H9V29H6ZM4 36L8 30L11 33Z"/>
  <path fill="#b66516" d="M13.5 3V7L8 13L7 10ZM4 37.5L12.5 33V37.5Z"/>
</svg>`;
/** Not yet earned: hangs on the greyed picture of a building or a soldier. 64x64, drawn 20 to 40 pixels wide. */
export const LOCK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="lock-iron" x2=".85" y2=".45">
      <stop stop-color="#56606a"/><stop offset=".33" stop-color="#e4e6d5"/><stop offset=".64" stop-color="#89959a"/><stop offset="1" stop-color="#48505a"/>
    </linearGradient>
    <linearGradient id="lock-brass" x2=".25" y2="1">
      <stop stop-color="#fff2a2"/><stop offset=".42" stop-color="#f6ba45"/><stop offset="1" stop-color="#b3601e"/>
    </linearGradient>
  </defs>
  <path d="M16 30V21A16 16 0 0 1 48 21V30" fill="none" stroke="#241713" stroke-width="11"/>
  <path d="M16 30V21A16 16 0 0 1 48 21V30" fill="none" stroke="url(#lock-iron)" stroke-width="5"/>
  <path d="M14 21Q15 5 31 4" fill="none" stroke="#fffadd" stroke-width="2"/>
  <path fill="#834019" stroke="#25150e" stroke-width="4" d="M7 30L11 26Q32 20 53 26L57 30V53L52 58Q32 64 12 58L7 53Z"/>
  <path fill="url(#lock-brass)" d="M9 31L12 28Q32 22 52 28L55 31V50L51 54Q32 60 13 54L9 50Z"/>
  <path fill="#fff4aa" d="M9 45V31L12 28Q32 22 52 28Q31 26 14 31L12 33Z"/>
  <path fill="#ffe38a" d="M24 40a8 8 0 1 1 13 6l2 8H25l2-8Z"/>
  <path fill="#271712" d="M25 38a7 7 0 1 1 11 5.75L38 52H26L28 43.75A7 7 0 0 1 25 38"/>
  <g fill="#493025" stroke="#ffdc72" stroke-width="1.5">
    <circle cx="15" cy="42" r="3.5"/><circle cx="49" cy="42" r="3.5"/>
  </g>
  <path fill="#c2bca2" d="M13 42q0-3 4-2ZM47 42q0-3 4-2Z"/>
</svg>`;
