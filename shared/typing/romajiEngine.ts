/**
 * Japanese Romaji Typing Engine (Finite State Machine + Prefix Matching)
 *
 * Supports flexible romaji input variants:
 *  - し: si / shi / ci
 *  - ち: ti / chi
 *  - つ: tu / tsu
 *  - ふ: hu / fu
 *  - じ: zi / ji
 *  - ん: nn / xn / single n (when followed by non-vowel, non-y, non-n)
 *  - っ: doubled next consonant OR ltu / xtu / ltsu
 *  - 拗音 (しゃ/ちゃ/じゃ/きゃ etc.) with multiple valid spellings
 */

const BASE_KANA_MAP: Record<string, string[]> = {
  あ: ['a'], い: ['i'], う: ['u', 'wu', 'whu'], え: ['e'], お: ['o'],
  か: ['ka', 'ca'], き: ['ki'], く: ['ku', 'cu', 'qu'], け: ['ke'], こ: ['ko', 'co'],
  さ: ['sa'], し: ['si', 'shi', 'ci'], す: ['su'], せ: ['se', 'ce'], そ: ['so'],
  た: ['ta'], ち: ['ti', 'chi'], つ: ['tu', 'tsu'], て: ['te'], と: ['to'],
  な: ['na'], に: ['ni'], ぬ: ['nu'], ね: ['ne'], の: ['no'],
  は: ['ha'], ひ: ['hi'], ふ: ['hu', 'fu'], へ: ['he'], ほ: ['ho'],
  ま: ['ma'], み: ['mi'], む: ['mu'], め: ['me'], も: ['mo'],
  や: ['ya'], ゆ: ['yu'], よ: ['yo'],
  ら: ['ra'], り: ['ri'], る: ['ru'], れ: ['re'], ろ: ['ro'],
  わ: ['wa'], を: ['wo'],
  ん: ['nn', 'xn'],
  が: ['ga'], ぎ: ['gi'], ぐ: ['gu'], げ: ['ge'], ご: ['go'],
  ざ: ['za'], じ: ['zi', 'ji'], ず: ['zu'], ぜ: ['ze'], ぞ: ['zo'],
  だ: ['da'], ぢ: ['di'], づ: ['du'], で: ['de'], ど: ['do'],
  ば: ['ba'], び: ['bi'], ぶ: ['bu'], べ: ['be'], ぼ: ['bo'],
  ぱ: ['pa'], ぴ: ['pi'], ぷ: ['pu'], ぺ: ['pe'], ぽ: ['po'],
  ぁ: ['la', 'xa'], ぃ: ['li', 'xi'], ぅ: ['lu', 'xu'], ぇ: ['le', 'xe'], ぉ: ['lo', 'xo'],
  ゃ: ['lya', 'xya'], ゅ: ['lyu', 'xyu'], ょ: ['lyo', 'xyo'],
  っ: ['ltu', 'xtu', 'ltsu', 'xtsu'],
  ゎ: ['lwa', 'xwa'],
  ー: ['-'],
  '、': [','],
  '。': ['.'],
  '！': ['!'],
  '？': ['?'],
};

const RAW_DIGRAPH_KANA_MAP: Record<string, string[]> = {
  きゃ: ['kya'], きゅ: ['kyu'], きょ: ['kyo'],
  ぎゃ: ['gya'], ぎゅ: ['gyu'], ぎょ: ['gyo'],
  しゃ: ['sya', 'sha'], しゅ: ['syu', 'shu'], しょ: ['syo', 'sho'],
  じゃ: ['zya', 'ja', 'jya'], じゅ: ['zyu', 'ju', 'jyu'], じょ: ['zyo', 'jo', 'jyo'],
  ちゃ: ['tya', 'cha', 'cya'], ちゅ: ['tyu', 'chu', 'cyu'], ちょ: ['tyo', 'cho', 'cyo'],
  にゃ: ['nya'], にゅ: ['nyu'], にょ: ['nyo'],
  ひゃ: ['hya'], ひゅ: ['hyu'], ひょ: ['hyo'],
  びゃ: ['bya'], びゅ: ['byu'], びょ: ['byo'],
  ぴゃ: ['pya'], ぴゅ: ['pyu'], ぴょ: ['pyo'],
  みゃ: ['mya'], みゅ: ['myu'], みょ: ['myo'],
  りゃ: ['rya'], りゅ: ['ryu'], りょ: ['ryo'],
  ふぁ: ['fa'], ふぃ: ['fi'], ふぇ: ['fe'], ふぉ: ['fo'],
  てぃ: ['thi'], でぃ: ['dhi'],
  うぃ: ['wi', 'whi'], うぇ: ['we', 'whe'], うぉ: ['who'],
  ゔぁ: ['va'], ゔぃ: ['vi'], ゔぇ: ['ve'], ゔぉ: ['vo'],
  くぁ: ['qa', 'kwa'], くぃ: ['qi'], くぇ: ['qe'], くぉ: ['qo'],
};

/**
 * Builds the complete digraph table so every digraph (e.g. しゃ, ふぁ, てぃ)
 * accepts BOTH its direct romaji spellings AND every base-kana + small-kana (L/X)
 * combination (e.g. silya/sixya/shilya/shixya/cilya/cixya).
 */
function buildDigraphKanaMap(): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [digraph, baseOptions] of Object.entries(RAW_DIGRAPH_KANA_MAP)) {
    const chars = Array.from(digraph);
    const expanded = new Set<string>(baseOptions);
    if (chars.length === 2) {
      const firstOpts = BASE_KANA_MAP[chars[0]] ?? (chars[0] === 'ゔ' ? ['vu'] : []);
      const secondOpts = BASE_KANA_MAP[chars[1]] ?? [];
      for (const a of firstOpts) {
        for (const b of secondOpts) {
          expanded.add(a + b);
        }
      }
    }
    result[digraph] = Array.from(expanded);
  }
  return result;
}

const DIGRAPH_KANA_MAP: Record<string, string[]> = buildDigraphKanaMap();

export interface KanaToken {
  kana: string;
  options: string[];
}

/**
 * Tokenizes a hiragana (or ASCII) reading into FSM tokens with all valid romaji paths.
 */
export function tokenizeReading(reading: string): KanaToken[] {
  const tokens: KanaToken[] = [];
  const chars = Array.from(reading.replace(/[ァ-ヶ]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-0x60)));
  let i = 0;

  while (i < chars.length) {
    const cur = chars[i];
    const next = chars[i + 1];

    // 1. Handle small tsu (っ) combined with following consonant
    if (cur === 'っ' && next) {
      const nextTwo = chars[i + 2] ? next + chars[i + 2] : '';
      const targetKey = DIGRAPH_KANA_MAP[nextTwo] ? nextTwo : next;
      const targetOpts =
        DIGRAPH_KANA_MAP[targetKey] ?? BASE_KANA_MAP[targetKey] ?? null;

      if (targetOpts) {
        const doubled: string[] = [];
        for (const opt of targetOpts) {
          const firstChar = opt[0];
          if (firstChar && /[bcdfghjklmpqrstvwxyz]/.test(firstChar)) {
            doubled.push(firstChar + opt);
          }
        }
        // Also allow explicit ltu/xtu/ltsu/xtsu + target
        for (const soku of ['ltu', 'xtu', 'ltsu', 'xtsu']) {
          for (const opt of targetOpts) {
            doubled.push(soku + opt);
          }
        }
        tokens.push({
          kana: 'っ' + targetKey,
          options: Array.from(new Set(doubled)),
        });
        i += 1 + targetKey.length;
        continue;
      }
    }

    // 2. Handle digraphs (しゃ, ちゅ, きょ, etc.)
    if (next && DIGRAPH_KANA_MAP[cur + next]) {
      tokens.push({
        kana: cur + next,
        options: [...DIGRAPH_KANA_MAP[cur + next]],
      });
      i += 2;
      continue;
    }

    // 3. Handle ん (allow single 'n' when next token doesn't start with a,i,u,e,o,y,n)
    if (cur === 'ん') {
      const options = ['nn', 'xn'];
      if (next) {
        const nextTwo = chars[i + 2] ? next + chars[i + 2] : '';
        const nextOpts =
          DIGRAPH_KANA_MAP[nextTwo] ?? BASE_KANA_MAP[next] ?? [next.toLowerCase()];
        const startsWithAmbiguous = nextOpts.some((opt) =>
          /^[aiueoyn]/.test(opt),
        );
        if (!startsWithAmbiguous) {
          options.unshift('n');
        }
      }
      tokens.push({ kana: 'ん', options });
      i += 1;
      continue;
    }

    // 4. Single kana or ASCII fallback
    if (BASE_KANA_MAP[cur]) {
      tokens.push({ kana: cur, options: [...BASE_KANA_MAP[cur]] });
    } else if (/[a-zA-Z0-9\-,.!? ]/.test(cur)) {
      tokens.push({ kana: cur, options: [cur.toLowerCase()] });
    }
    i += 1;
  }

  return tokens;
}

// Gameplay uses ASCII letters and a hyphen for Japanese long vowels.
// Other punctuation and spaces are display-only. Both ko-hi- and koohii are valid.
export function tokenizeGameReading(reading:string):KanaToken[]{
  const result:KanaToken[]=[];
  for(const token of tokenizeReading(reading)){
    if(token.kana==='ー'){
      const prev=result[result.length-1];const vowels=[...new Set((prev?.options??[]).map(x=>x.match(/[aeiou]$/)?.[0]).filter((x):x is string=>!!x))];
      result.push({kana:token.kana,options:['-',...vowels]});
      continue;
    }
    const options=token.options.filter(x=>/^[a-z]+$/.test(x));if(options.length)result.push({...token,options});
  }
  return result;
}

export interface KeystrokeOutcome {
  hit: boolean;
  expectedKey: string;
  tokenCompleted: boolean;
  wordCompleted: boolean;
}

export interface TypingDisplayState {
  typedRomaji: string;
  remainingRomaji: string;
  typedKana: string;
  remainingKana: string;
  nextExpectedChar: string;
  progress: number;
}

/**
 * Stateful Finite State Machine for one Japanese typing prompt.
 */
export class RomajiTypingFSM {
  private tokens: KanaToken[] = [];
  private tokenIndex = 0;
  private activeBuffer = '';
  private committedRomaji = '';

  constructor(reading: string,private canonicalOnly=false) {
    this.reset(reading);
  }

  public reset(reading: string): void {
    this.tokens = tokenizeGameReading(reading);if(this.canonicalOnly)this.tokens=this.tokens.map(t=>({...t,options:t.options.slice(0,1)}));
    this.tokenIndex = 0;
    this.activeBuffer = '';
    this.committedRomaji = '';
  }

  public isComplete(): boolean {
    return this.tokenIndex >= this.tokens.length;
  }

  public getCurrentExpectedChar(): string {
    const token = this.tokens[this.tokenIndex];
    if (!token) return '';
    const matching = this.getMatchingOptions(token, this.activeBuffer);
    const preferred = matching[0] ?? token.options[0] ?? '';
    const nextInCur = preferred[this.activeBuffer.length];
    if (nextInCur) return nextInCur;
    const nextToken = this.tokens[this.tokenIndex + 1];
    return nextToken?.options[0]?.[0] ?? '';
  }

  private getMatchingOptions(token: KanaToken, prefix: string): string[] {
    if (!prefix) return token.options;
    return token.options.filter((opt) => opt.startsWith(prefix));
  }

  /**
   * Process a single ASCII key press (already lowercased).
   */
  public handleKey(rawKey: string): KeystrokeOutcome {
    if (this.isComplete()) {
      return { hit: false, expectedKey: '', tokenCompleted: false, wordCompleted: true };
    }

    const key = rawKey.toLowerCase();
    const token = this.tokens[this.tokenIndex];
    const expectedKey = this.getCurrentExpectedChar();
    const candidate = this.activeBuffer + key;
    const matches = this.getMatchingOptions(token, candidate);

    if (matches.length > 0) {
      // Exact match completes this token unless 'n' can still become 'nn'
      const exactMatch = matches.find((m) => m === candidate);
      if (exactMatch && !(token.kana === 'ん' && candidate === 'n' && matches.length > 1)) {
        this.committedRomaji += candidate;
        this.activeBuffer = '';
        this.tokenIndex += 1;
        return {
          hit: true,
          expectedKey,
          tokenCompleted: true,
          wordCompleted: this.isComplete(),
        };
      }

      // Advance prefix within current token
      this.activeBuffer = candidate;
      return {
        hit: true,
        expectedKey,
        tokenCompleted: false,
        wordCompleted: false,
      };
    }

    // Special flexible case: player typed single 'n' for ん, and now presses the first key of the NEXT token!
    if (
      token.kana === 'ん' &&
      this.activeBuffer === 'n' &&
      token.options.includes('n') &&
      this.tokenIndex + 1 < this.tokens.length
    ) {
      const nextToken = this.tokens[this.tokenIndex + 1];
      const nextMatches = this.getMatchingOptions(nextToken, key);
      if (nextMatches.length > 0) {
        // Commit 'n' for ん and immediately process key on next token
        this.committedRomaji += 'n';
        this.activeBuffer = '';
        this.tokenIndex += 1;
        return this.handleKey(key);
      }
    }

    // Miss!
    return {
      hit: false,
      expectedKey,
      tokenCompleted: false,
      wordCompleted: false,
    };
  }

  public getDisplayState(): TypingDisplayState {
    const typedKana = this.tokens
      .slice(0, this.tokenIndex)
      .map((t) => t.kana)
      .join('');
    const remainingKana = this.tokens
      .slice(this.tokenIndex)
      .map((t) => t.kana)
      .join('');

    let remainingRomaji = '';
    if (this.tokenIndex < this.tokens.length) {
      const cur = this.tokens[this.tokenIndex];
      const matching = this.getMatchingOptions(cur, this.activeBuffer);
      // Prefer 'nn' in guide if player hasn't started ん, or the shortest matching option
      const guideCur = matching[0] ?? cur.options[0] ?? '';
      remainingRomaji += guideCur.slice(this.activeBuffer.length);

      for (let i = this.tokenIndex + 1; i < this.tokens.length; i++) {
        remainingRomaji += this.tokens[i].options[0] ?? '';
      }
    }

    const totalLen = this.committedRomaji.length + this.activeBuffer.length + remainingRomaji.length;
    const typedLen = this.committedRomaji.length + this.activeBuffer.length;

    return {
      typedRomaji: this.committedRomaji + this.activeBuffer,
      remainingRomaji,
      typedKana,
      remainingKana,
      nextExpectedChar: this.getCurrentExpectedChar(),
      progress: totalLen > 0 ? typedLen / totalLen : 1,
    };
  }
}
