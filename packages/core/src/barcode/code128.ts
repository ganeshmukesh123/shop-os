import { CoreError } from "../errors";

/**
 * Code 128 symbols 0 to 106 as bar and space widths in modules, bar first (spec 002 research
 * D13, OD-3 in-house). 103 to 105 start sets A, B and C; 106 is the stop (with its final bar).
 */
export const CODE128_PATTERNS: readonly string[] = [
  "212222",
  "222122",
  "222221",
  "121223",
  "121322",
  "131222",
  "122213",
  "122312",
  "132212",
  "221213",
  "221312",
  "231212",
  "112232",
  "122132",
  "122231",
  "113222",
  "123122",
  "123221",
  "223211",
  "221132",
  "221231",
  "213212",
  "223112",
  "312131",
  "311222",
  "321122",
  "321221",
  "312212",
  "322112",
  "322211",
  "212123",
  "212321",
  "232121",
  "111323",
  "131123",
  "131321",
  "112313",
  "132113",
  "132311",
  "211313",
  "231113",
  "231311",
  "112133",
  "112331",
  "132131",
  "113123",
  "113321",
  "133121",
  "313121",
  "211331",
  "231131",
  "213113",
  "213311",
  "213131",
  "311123",
  "311321",
  "331121",
  "312113",
  "312311",
  "332111",
  "314111",
  "221411",
  "431111",
  "111224",
  "111422",
  "121124",
  "121421",
  "141122",
  "141221",
  "112214",
  "112412",
  "122114",
  "122411",
  "142112",
  "142211",
  "241211",
  "221114",
  "413111",
  "241112",
  "134111",
  "111242",
  "121142",
  "121241",
  "114212",
  "124112",
  "124211",
  "411212",
  "421112",
  "421211",
  "212141",
  "214121",
  "412121",
  "111143",
  "111341",
  "131141",
  "114113",
  "114311",
  "411113",
  "411311",
  "113141",
  "114131",
  "311141",
  "411131",
  "211412",
  "211214",
  "211232",
  "2331112",
];

const START_B = 104;
const STOP = 106;
const CHECKSUM_MODULUS = 103;
/** Set B carries printable ASCII: space (32) to tilde (126), as values 0 to 94. */
const FIRST_CHARACTER = 32;
const LAST_CHARACTER = 126;

export interface ICode128 {
  /** Start B, the data values, the checksum and the stop */
  values: number[];
  checksum: number;
  /** Every bar and space width in order, bar first: draw from it */
  pattern: string;
  /** The symbol's width in modules, without the quiet zones */
  moduleCount: number;
}

/**
 * Encode a label's code in Code 128 set B (ITM-0042). The checksum is start B plus each value
 * times its position, modulo 103. Refuses an empty code or characters set B cannot carry.
 */
export function encodeCode128B(text: string): ICode128 {
  const codes = [...text].map((character) => character.codePointAt(0)!);
  if (codes.length === 0 || codes.some((code) => code < FIRST_CHARACTER || code > LAST_CHARACTER)) {
    throw new CoreError(
      "INVALID_BARCODE",
      "A label code needs letters, digits and simple signs only",
    );
  }
  const data = codes.map((code) => code - FIRST_CHARACTER);
  const weighted = data.reduce(
    (total, value, valueIndex) => total + value * (valueIndex + 1),
    START_B,
  );
  const checksum = weighted % CHECKSUM_MODULUS;
  const values = [START_B, ...data, checksum, STOP];
  const pattern = values.map((value) => CODE128_PATTERNS[value]!).join("");
  const moduleCount = [...pattern].reduce((total, digit) => total + Number(digit), 0);
  return { values, checksum, pattern, moduleCount };
}
