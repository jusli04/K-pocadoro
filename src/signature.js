// Turns a name into an invented signature: a list of pen strokes to draw.
// It is made-up handwriting of the name, not a copy of anyone's autograph.
// Pure maths, no page access.
//
// Letter shapes: Hershey Script Simplex, by Dr. A. V. Hershey (U.S. National
// Bureau of Standards). Most fonts store outlines; these store the path a pen
// takes. Each letter is "left+right edge, stroke, stroke..." and every pair of
// characters is one x,y point.
import { seededRandom } from './reveal.js';

const LETTERS = {
  a: "EU NNMLKKIKGLFMEOEQFSHTJTLSMQOKNPNSOTPTRSSRUO",
  b: "FT FOHLKGLEMBM@L?J@IBHFGMGSHTITKSMQNNNKOOPPRPTO",
  c: "FQ MMMLLKJKHLGMFOFQGSITLTORQO",
  d: "EU NNMLKKIKGLFMEOEQFSHTJTLSMQS? OKNPNSOTPTRSSRUO",
  e: "GQ HRJQKPLNLLKKJKHLGNGQHSJTLTNSORQO",
  f: "HP HOLJNGOEPBP@O?M@LBJJGSDZC]C_D`F_G\\HSITKTMSNRPO",
  g: "ET NNMLKKIKGLFMEOEQFSHTJTLSMR OKMRI]H_F`E_E]FZIWLUNTQRTO",
  h: "FU FOHLKGLEMBM@L?J@IBHFGLFT FTGQHOJLLKNKOLONNQNSOTPTRSSRUO",
  i: "IP LFLGMGMFLF IOKKIQISJTKTMSNRPO",
  j: "IP LFLGMGMFLF IOKKE]D_B`A_A]BZEWHUJTMRPO",
  k: "FT FOHLKGLEMBM@L?J@IBHFGLFT FTGQHOJLLKNKOLONMOJO JOLPMSNTOTQSRRTO",
  l: "HP HOJLMGNEOBO@N?L@KBJFIMISJTKTMSNRPO",
  m: ">W >O@LBKCLCMBQAT BQCOELGKIKJLJMIQHT IQJOLLNKPKQLQNPQPSQTRTTSURWO",
  n: "CU COELGKHLHMGQFT GQHOJLLKNKOLONNQNSOTPTRSSRUO",
  o: "ES KKIKGLFMEOEQFSHTJTLSMRNPNNMLKKJLJNKPMQPQRPSO",
  p: "DS DOFLGJFN@` FNGLIKKKMLNNNPMRLSJT FSHTKTNSPRSO",
  q: "ET NNMLKKIKGLFMEOEQFSHTJTLS OKNNLSIZH]H_I`K_L\\LUNTQRTO",
  r: "FS FOHLIJILLLMMMOLRLSMTNTPSQRSO",
  s: "GR GOILJJJLLOMQMSKT GSITMTOSPRRO",
  t: "HQ HOJLLH O?IQISJTLTNSORQO IGPG",
  u: "ET EOGKEQESFTHTJSLQNN OKMQMSNTOTQSRRTO",
  v: "ET EOGKFPFSGTHTKSMQNNNK NKOOPPRPTO",
  w: "BW EKCMBPBRCTETGSIQ KKIQISJTLTNSPQQNQK QKROSPUPWO",
  x: "CS COELGKIKJLJSKTNTQRSO PLOKMKLLHSGTETDS",
  y: "ET EOGKEQESFTHTJSLQNN OKI]H_F`E_E]FZIWLUNTQRTO",
  z: "ES EOGLIKKKMMMOLQJSGTIUJWJZI]H_F`E_E]FZIWLUPRSO",
  A: "@T @TBSEPHLLEO?OTNQLNJLGJEJDKDMEOGQJSMTRT",
  B: "?V LAMBMELIKLJNHQFSDTCTBSBPCKDHEFGCIAK@N?Q?S@TBTDSFRGPHMI LIMIPJQKRMRPQRPSNTKTISHQ",
  C: "AU MEMFNGPGRFSDSBR@P?M?J@HBFEEGDKDOERFSHTJTMSOQPO",
  D: "@W M?K@JBIFHLGOFQDSBT@T?S?Q@PBPDQFSITLTOSQQSMTHTDSAR@P?M?KAKCLFNIPKSMUN",
  E: "AU OCODPERESDSBR@O?K?H@GBGEHGIHLIIIFJEKDMDPERFSITLTOSQQRO",
  F: "AU KEIEGDFBG@J?M?Q@T@V? Q@OGMMKQISGTETCSBQBOCNENGO JISI",
  G: "@W @TBSFOIJJGKCK@J?I?H@GBGEHGJHNHQGRFSDSJROQQOSLTHTESCQBOBM",
  H: "?W FFDECCCBD@F?G?I@JBJDIHGNERCTAT@S@Q FKOHQGTEVCWAW@V?U?SAQEOKNPNSOTPTRSSRUO",
  I: "BS PONMLJKHJEJBK@L?N?O@PBPEOJMOLQJSHTFTDSCQCODNFNHO",
  J: "CR MWKTIOHIHCI@K?M?N@OCOFNKKTIZH]G_E`D_D]EZGWIULSPQ",
  K: "?W FFDECCCBD@F?G?I@JBJDIHGNERCTAT@S@Q WBW@V?U?S@QBOEMGKHIH KHLJLQMSNTOTQSRRTO",
  L: "BU FKHKLJOHQFRDRAQ?O?N@MBLGKLJOIQGSETCTBSBQCPEPGQJSMTOTRSTQ",
  M: "9Z >F<E;C;B<@>???A@BBBDAI@M>T @MCEEAF@H?I?K@LBLDKIJMHT JMMEOAP@R?S?U@VBVDUISPSSTTUTWSXRZO",
  N: ">V CFAE@C@BA@C?D?F@GBGDFIEMCT EMHEJAK@M?O?Q@RBRDQIOPOSPTQTSSTRVO",
  O: "AV M?J@HBFEEGDKDOERFSHTJTMSOQQNRLSHSDRAQ@O?M?KAKDLGNJPLSNUO",
  P: "?X LAMBMELIKLJNHQFSDTCTBSBPCKDHEFGCIAK@N?S?U@VAWCWFVHUISJPJNIMH",
  Q: "AW NEMGLHJIHIGGGEHBJ@M?P?R@SBSFRIPLLPIRGSDTBTASAQBPDPFQISLTOTRSTQ",
  R: "?X LAMBMELIKLJNHQFSDTCTBSBPCKDHEFGCIAK@N?R?T@UAVCVFUHTIRJOJLIMJNLNQOSQTSSTRVO",
  S: "AU ATCSEQHMJJLFMCM@L?K?J@IBIDJFLHOJQLRNRPQRPSMTITFSDQCOCM",
  T: "AT KEIEGDFBG@J?M?Q@T@V? Q@OGMMKQISGTETCSBQBOCNENGO",
  U: ">V CFAE@C@BA@C?D?F@GBGDFHEKDODQESGTITKSLRNNQFS? QFPJOPOSPTQTSSTRVO",
  V: "?V DFBEACABB@D?E?G@HBHDGHFKEOERFTHTJSMPOMQIRFSBS@R?Q?P@OBODPGRITJ",
  W: "<X AF?E>C>B?@A?B?D@EBEEDT N?DT N?LT Z?X@UCRGOMLT",
  X: "?W GEEEDDDBE@G?I?K@LBLEJNJQKSMTOTQSRQROQNON VBV@U?S?Q@OBMEINGQESCTAT@S@Q",
  Y: "?V DFBEACABB@D?E?G@HBHDGHFKEOEQFSGTITKSMQONPLRF T?RFOPMVK[I_G`F_F]GZIWLTORTO",
  Z: "AV NEMGLHJIHIGGGEHBJ@M?P?R@SBSFRIPMMPISGTDTCSCQDPGPIQJRKTKWJZI\\G_E`D_D]EZGWJTMRSO",
};
const BASELINE = 9;
const num = (c) => c.charCodeAt(0) - 75;
const points = (text) => Array.from({ length: text.length / 2 }, (_, i) => [num(text[i * 2]), num(text[i * 2 + 1])]);
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Rounds off the corners by curving through every point (Catmull-Rom).
function smooth(pts, steps = 6) {
  if (pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t
        + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t
        + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  return [...out, pts.at(-1)];
}

// The last thing they draw. Which one depends on the name.
const FLOURISHES = [
  // a swoosh under the name that loops back
  (w) => [[[w * 1.02, 13], [w * 0.6, 17], [w * 0.1, 21], [w * 0.02, 18], [w * 0.3, 16], [w * 0.75, 19], [w * 1.12, 14]]],
  // a heart after the name
  (w) => [[[w + 9, 8], [w + 3, 1], [w + 3, -5], [w + 7, -6], [w + 9, -2], [w + 12, -7], [w + 17, -5], [w + 16, 1], [w + 9, 9]], [[w * 0.05, 17], [w * 0.5, 15], [w * 0.95, 17]]],
  // a star, drawn without lifting the pen
  (w) => [[[w * 0.05, 18], [w * 0.5, 15], [w * 0.95, 16]], [[w + 4, 6], [w + 9, -9], [w + 14, 6], [w + 2, -3], [w + 16, -3], [w + 4, 6]]],
  // two loops under the name
  (w) => [[[w * 0.05, 15], [w * 0.35, 17], [w * 0.48, 21], [w * 0.4, 23], [w * 0.36, 19], [w * 0.62, 16], [w * 0.74, 20], [w * 0.66, 22], [w * 0.62, 18], [w * 1.08, 13]]],
];

// Returns { strokes, width, height }, or null if the name has letters this
// alphabet can't write, like Hangul.
export function signature(name) {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '');
  if (!/[a-z]/i.test(plain) || /[^\x00-\x7f]/.test(plain)) return null;
  const rng = seededRandom(`${name.toLowerCase()} signature`);
  // Each name gets its own handwriting.
  const slant = 0.12 + rng() * 0.3;
  const squeeze = 0.8 + rng() * 0.15;
  const rise = rng() * 0.12;
  const big = 1.35 + rng() * 0.35;
  const flourish = FLOURISHES[Math.floor(seededRandom(`${name.toLowerCase()} signature`)() * FLOURISHES.length)];

  const strokes = [];
  let x = 0;
  let first = true;
  for (const ch of plain) {
    const glyph = LETTERS[ch];
    if (!glyph) { if (ch === ' ' || ch === '-') { x += 8; first = true; } continue; }
    const [edges, ...paths] = glyph.split(' ');
    const [left, right] = [num(edges[0]), num(edges[1])];
    const size = first ? big : 0.95 + rng() * 0.15;
    for (const path of paths) {
      const pts = points(path).map(([px, py]) => [x + (px - left) * size * squeeze, (py - BASELINE) * size + BASELINE]);
      const last = strokes.at(-1);
      if (last && gap(last.at(-1), pts[0]) < 3.5) last.push(...pts.slice(1)); // joined-up writing
      else strokes.push(pts);
    }
    x += (right - left - (first ? 3 : 0)) * size * squeeze; // tuck in after the capital
    first = false;
  }
  strokes.push(...flourish(x));

  const curved = strokes.map((s) => (flourish === FLOURISHES[2] && s === strokes.at(-1) ? s : smooth(s)))
    .map((s) => s.map(([px, py]) => [px - (py - BASELINE) * slant, py - px * rise]));
  const all = curved.flat();
  const [minX, minY] = [0, 1].map((k) => Math.min(...all.map((p) => p[k])));
  const [maxX, maxY] = [0, 1].map((k) => Math.max(...all.map((p) => p[k])));
  return {
    strokes: curved.map((s) => s.map(([px, py]) => [px - minX, py - minY])),
    width: maxX - minX,
    height: maxY - minY,
  };
}
