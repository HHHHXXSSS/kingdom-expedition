import type { WeaponId } from './progression';

// Portraits for the six pieces of royal equipment, on a common 96-unit grid.
const drawings: Record<WeaponId, string> = {
  bow: `<path d="M10 68L81 82L68 12" stroke="#ffefbb" fill="none"/>
    <path fill="#f09531" d="M4 69Q13 43 32 39L38 29Q43 17 68 7L75 16L61 17Q44 26 42 42Q23 48 18 63L15 76Z"/>
    <path fill="#83eb91" d="M6 67L5 50L15 53L14 40L29 39L18 50ZM67 7L50 6L52 15L40 15L39 29L51 18Z"/>
    <path fill="#ffd55f" d="M24 40L39 25L48 37L35 49Z"/>
    <path d="M18 18L79 79" stroke-width="6"/><path d="M18 18L79 79" stroke-width="2" stroke="#fff8c5"/>
    <path fill="#e9fffb" d="M10 10L33 15L24 24L16 31Z"/><path fill="#56ccc3" d="M10 10L24 24L17 30Z" stroke-width="1.6"/>
    <path fill="#fa5943" d="M63 64L64 52L82 67L82 81L67 82L53 65Z"/><path d="M64 64L86 86"/>`,
  wand: `<path fill="#9554bb" d="M9 79L61 27L70 37L17 88L8 90Z"/>
    <path d="M13 81L60 34" stroke="#f0a2f9" stroke-width="2"/>
    <path fill="#f8a129" d="M10 74L23 86L11 92L5 86ZM38 42L53 57L45 64L31 50Z"/>
    <path fill="#ffdc60" d="M79 9Q49 -1 38 21Q26 43 52 59Q75 70 89 39Q70 52 56 39Q47 22 79 9Z"/>
    <path fill="#9d57eb" d="M74 8L91 26L68 43L54 23Z"/>
    <path fill="#f6b8ff" stroke-width="1.5" d="M74 8L71 25L54 23Z"/>
    <path fill="#643cca" stroke-width="1.5" d="M71 25L91 26L68 43Z"/>
    <path fill="#fffde8" stroke="none" d="M71 11L74 21L84 23L74 27L71 36L68 27L58 23L68 21Z"/>`,
  sword: `<path fill="#a5cbed" d="M24 50L66 9L89 6L85 30L45 69Z"/>
    <path fill="#fffcda" d="M24 50L66 9L89 6L33 60Z"/>
    <path fill="#3a75ad" stroke="none" d="M47 59L80 27L82 18L42 56Z"/>
    <path fill="#e23549" d="M6 80L32 54L42 64L15 89Z"/><path d="M14 71L26 80M23 63L34 72"/>
    <path fill="#ffbc33" d="M9 44L12 32L25 46L42 51L50 69L64 84L51 85L29 65Z"/>
    <path fill="#ffed76" d="M18 52L47 48L43 76L28 66Z"/>
    <path fill="#ed3b55" d="M27 56L40 54L38 67Z"/><path fill="#ffca42" d="M4 76L19 90L6 91Z"/>`,
  drum: `<path fill="#c43732" d="M14 34L82 30L84 70Q55 96 17 76Z"/>
    <path fill="#ff7139" stroke="none" d="M25 46L50 52L52 81L27 76Z"/>
    <path fill="none" stroke="#ffce55" stroke-width="4" d="M14 42L28 73L39 47L55 76L67 46L76 66L82 42"/>
    <path fill="#f6a42f" d="M13 67Q47 84 84 61L86 72Q53 99 14 77Z"/>
    <path fill="#ffd04f" d="M11 34L83 25L85 37Q55 64 12 45Z"/>
    <ellipse cx="47" cy="30" rx="37" ry="15" fill="#fff1bf" transform="rotate(-6 47 30)"/>
    <path d="M24 26L7 9M69 22L88 5" stroke-width="8"/><path d="M24 26L7 9M69 22L88 5" stroke="#fac05c"/>
    <circle cx="24" cy="26" r="8" fill="#ef424b"/><circle cx="69" cy="22" r="8" fill="#ef424b"/>`,
  spear: `<path fill="#814058" d="M6 82L63 25L70 33L14 91L5 91Z"/>
    <path stroke="#ffd77b" d="M10 85L53 43" stroke-width="2"/>
    <path fill="#3bc8c9" d="M44 42Q27 40 18 22L18 32L6 30Q17 50 44 55Z"/>
    <path fill="#74f4ed" d="M36 45L21 37L15 53L4 56L18 62Z"/>
    <path fill="#d0eaff" d="M44 31L90 5L70 51L55 53L43 41Z"/>
    <path fill="#ffffdd" d="M44 31L90 5L52 45L42 41Z"/>
    <path fill="#ffb327" d="M33 27L48 39L56 35L61 42L56 50L68 66L48 60L35 47Z"/>
    <path fill="#1bb5d4" d="M39 38L52 43L55 56L43 51Z"/>`,
  flag: `<path fill="#b07136" d="M12 87L27 8L34 10L20 89Z"/>
    <path fill="#db303f" d="M31 14Q52 6 62 19Q71 31 92 25L79 44L86 65Q68 73 54 58Q43 48 25 55Z"/>
    <path fill="#fa5840" stroke="none" d="M34 16Q50 11 60 19L49 49L29 43Z"/>
    <path fill="none" stroke="#ffc34b" stroke-width="3" d="M33 49Q48 46 59 57Q70 66 80 62"/>
    <path fill="#fff291" stroke-width="2" d="M39 24L48 33L57 23L61 37L72 34L64 47L39 40Z"/>
    <path fill="#ffca4e" d="M23 13L32 3L40 16L29 22ZM9 81L24 84L21 92L7 90Z"/>`,
};

export function weaponArt(id: WeaponId) {
  return `<svg aria-hidden="true" viewBox="0 0 96 96" stroke="#252244" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
    ${drawings[id]}<path stroke="none" fill="#fffebd" d="M13 15L16 23L23 26L16 29L13 37L10 29L3 26L10 23ZM76 66L79 76L88 79L79 82L76 92L73 82L64 79L73 76Z"/>
  </svg>`;
}
