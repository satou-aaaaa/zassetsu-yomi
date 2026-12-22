// 雑節よみの問題を作る（ブラウザと node の両方で使う）。
// 中身は、国立天文台 暦計算室「暦Wiki」の「季節/雑節とは？」のページに書いてあることだけ（2026-12-01 に読んだ。要点は共有フォルダ games/zassetsu-research.md）。
// 二百二十日はページに決め方が無いので扱わない。二十四節気そのもの（nijushi-sekki）・月の異名（tsuki-imei）・和暦（wareki-yomi）とは重ねない。
// 1問は、手がかり（決め方・日付・説明・太陽黄経）から雑節の名前（8つ）を選ぶ（正解したら2段目「何をもとに決まる？」）か、
// 雑節の決まりの問いに答える。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回し・まちがいの選び肢は、足すだけでも過去の日の問題が変わる（選ぶ範囲が変わるため）。公開したあとは変えず、変えるときは qa/run.mjs の PINS を作り直して PR に理由を書く。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    zassetsu: ["国立天文台 暦Wiki「季節/雑節とは？」", "https://eco.mtk.nao.ac.jp/koyomi/wiki/B5A8C0E12FBBA8C0E1A4C8A4CFA1A9.html"],
  };

  // 1段目の答えになる雑節（8つ）
  const TERMS = ["節分", "彼岸", "社日", "八十八夜", "入梅", "半夏生", "土用", "二百十日"];
  // まぎらわしい相手（むずかしいは必ず選び肢に入れる）
  const PAIR = { 0: 6, 6: 0, 1: 2, 2: 1, 3: 7, 7: 3, 4: 5, 5: 4 };

  // 2段目「何をもとに決まる？」の4つ。名前と sub に1段目の答えの言葉を書かない
  const GROUPS = {
    zenjitsu: { name: "季節の始まりの前の日", sub: "立春などの1日前" },
    kazoeru: { name: "立春から日を数える", sub: "何日目かで決まる" },
    bunten: { name: "春分・秋分をもとにする", sub: "その前後や近くの日" },
    kokei: { name: "太陽の位置（黄経）で決まる", sub: "太陽黄経が何度か" },
  };
  const GRP_WHY = {
    zenjitsu: "節分は、もとは立春・立夏・立秋・立冬の前日のことでした。今は立春の前日だけが残っています。",
    kazoeru: "八十八夜は立春から数えて88日目、二百十日は立春から数えて210日目です。",
    bunten: "彼岸は春分・秋分の前後3日ずつの7日間、社日は春分・秋分にもっとも近い戊（つちのえ）の日です。",
    kokei: "入梅は太陽黄経80°、半夏生は100°、土用の入りは297°・27°・117°・207°で決まります。",
  };
  const GK = Object.keys(GROUPS);
  const GOF = { 0: "zenjitsu", 1: "bunten", 2: "bunten", 3: "kazoeru", 4: "kokei", 5: "kokei", 6: "kokei", 7: "kazoeru" };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  // part:wrongByRank:begin（shared-workflows の template/parts/data/wrongByRank.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function wrongByRank(R, ans, pool, n) { const u = [...new Set(pool)].filter((v) => v !== ans), lo = u.filter((v) => v < ans), hi = u.filter((v) => v > ans); if (lo.length + hi.length < n) return pickN(R, u, n); const a = Math.max(0, n - hi.length), b = Math.min(n, lo.length), r = a + Math.floor(R() * (b - a + 1)); return [...pickN(R, lo, r), ...pickN(R, hi, n - r)]; }
  // part:wrongByRank:end
  // part:freshTag:begin（shared-workflows の template/parts/data/freshTag.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function freshTag(tag, from) { const m = /\|(\d{4}-\d\d-\d\d):/.exec(String(tag || "")); return !m || m[1] >= from; }
  // part:freshTag:end
  // 数の選び肢は、2026-12-24 以降の日と練習だけ「正解より小さい選び肢の数」をどれも同じ割合にする（正解がいつも大きさの真ん中、をなくす。過去の日の問題は変えない）
  let FRESH = false;
  const numOf = (o) => { const ms = String(o).replace(/(\d),(?=\d{3})/g, "$1").match(/-?\d+(?:\.\d+)?万?/g); return ms && ms.length === 1 ? parseFloat(ms[0]) * (ms[0].endsWith("万") ? 1e4 : 1) : NaN; };
  function wrongOf(R, ans, ws, n) {
    const u = [...new Set(ws)].filter((x) => x !== ans), byNum = new Map(u.map((x) => [numOf(x), x]));
    if (!FRESH || typeof ans !== "string" || !Number.isFinite(numOf(ans)) || byNum.has(NaN) || byNum.size !== u.length || byNum.size < n || byNum.has(numOf(ans))) return pickN(R, ws, n);
    return wrongByRank(R, numOf(ans), [...byNum.keys()], n).map((v) => byNum.get(v));
  }
  const MEDIA = { kimari: "決め方", hiduke: "日付", setsumei: "雑節の説明", kokei: "太陽黄経", fact: "雑節の決まり" };

  // 言葉の選び肢：やさしいは3つ、ふつう・むずかしいは4つ。むずかしいはまぎらわしい相手（PAIR）を必ず入れる
  function distract(R, a, lv) {
    const all = TERMS.map((_, i) => i).filter((i) => i !== a);
    if (lv === 0) return pickN(R, all, 2);
    if (lv === 2) { const p = PAIR[a]; return [p, ...pickN(R, all.filter((i) => i !== p), 2)]; }
    return pickN(R, all, 3);
  }
  // 言葉を選ぶ問題。st：答えの番号（TERMS）、sit：問いの言い方、col：MEDIA の名前
  function act(st, sit, col) {
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), ds = distract(R, st, lv);
      return { type: "act", media: MEDIA[col], q: sit[si], opts: shuffle(R, [st, ...ds]).map((i) => TERMS[i]), ans: TERMS[st], rev: false, v: `${si}:${ds.join(".")}` };
    };
  }
  // A：雑節の名前を答える問題。two：2段目（何をもとに決まる？）を出すか。手がかりが決め方を言ってしまう問題は出さない
  const A = (id, lv, st, col, name, look, key, why, sit, two = true) =>
    ({ id, lv, a: st, ans: TERMS[st], grp: two ? GOF[st] : null, col, name, look, key, why, src: ["zassetsu"], make: act(st, sit, col) });
  const Q = (c) => [`${c}。この雑節は？`, `「${c}」。どれ？`, `${c}。当てはまる雑節は？`, `${c}。何という？`];

  // 決まりの問題。ans：答え、ws：まちがいの選び肢の候補（やさしいは2つ、ほかは3つ使う）、sit：問いの言い方
  // more：数の選び肢で、正解が大きさの真ん中ばかりにならないよう足した候補（2026-12-24 以降の日と練習だけ使う。過去の日の問題は変えない）
  function fact(sit, ans, ws, more = []) {
    return (R, lv) => {
      const all = FRESH ? ws.concat(more) : ws, si = ri(R, 0, sit.length - 1), ds = wrongOf(R, ans, all, lv === 0 ? 2 : 3);
      return { type: "fact", media: MEDIA.fact, q: sit[si], opts: shuffle(R, [ans, ...ds]), ans, rev: false, v: `${si}:${ds.map((d) => all.indexOf(d)).join(".")}` };
    };
  }
  const F = (id, lv, name, look, key, why, sit, ans, ws, more) => ({ id, lv, a: -1, ans, grp: null, col: "fact", name, look, key, why, src: ["zassetsu"], make: fact(sit, ans, ws, more) });
  const W = "暦Wiki「季節/雑節とは？」では、";

  const KINDS = [
    // ---- やさしい ----
    A("b1", 0, 0, "kimari", "立春の前日：節分", "豆まきをする日です。", "今の節分は、立春の前日（2月3日ごろ）です。",
      W + "節分は本来、立春・立夏・立秋・立冬の前日のことで、今は立春の前日だけが残るとしています。", Q("立春の前の日"), false),
    A("h1", 0, 3, "kimari", "立春から88日目：八十八夜", "数字が入る名前です。", "八十八夜は、立春から数えて88日目です。",
      W + "八十八夜は立春から数えて88日目（5月2日ごろ）としています。", Q("立春から数えて88日目"), false),
    A("hi1", 0, 1, "kimari", "春分を中日に7日間：彼岸", "春と秋に1回ずつあります。", "彼岸は、春分・秋分の前3日から後3日までの7日間です。",
      W + "彼岸は春分または秋分の前3日から後3日まで、計7日間としています。", Q("春分を真ん中にした7日間"), false),
    A("n1", 0, 7, "kimari", "立春から210日目：二百十日", "数字が入る名前です。", "二百十日は、立春から数えて210日目です。",
      W + "二百十日は立春から数えて210日目（9月1日ごろ）としています。", Q("立春から数えて210日目"), false),
    A("d1", 0, 6, "kimari", "立春などの前の約18日間：土用", "1年に4回あります。", "土用は、立春・立夏・立秋・立冬の前の約18日間です。",
      W + "土用は立春・立夏・立秋・立冬の前、約18日間としています。", Q("立春・立夏・立秋・立冬の前の、約18日間"), false),
    // ---- ふつう ----
    A("b2", 1, 0, "hiduke", "2月3日ごろ：節分", "冬のおわりの日です。", "今の節分は、立春の前日（2月3日ごろ）です。",
      W + "今の節分は立春の前日（2月3日ごろ）だけが残るとしています。", Q("2月3日ごろ")),
    A("h2", 1, 3, "hiduke", "5月2日ごろ：八十八夜", "名前に数字が入ります。", "八十八夜は、立春から数えて88日目（5月2日ごろ）です。",
      W + "八十八夜は立春から数えて88日目で、5月2日ごろとしています。", Q("5月2日ごろ")),
    A("ny1", 1, 4, "hiduke", "6月11日ごろ：入梅", "雨の季節の始まりです。", "入梅は太陽黄経80°（6月11日ごろ）です。",
      W + "入梅は太陽黄経80°（6月11日ごろ）としています。", Q("6月11日ごろ")),
    A("hg1", 1, 5, "hiduke", "7月2日ごろ：半夏生", "名前に「夏」が入ります。", "半夏生は太陽黄経100°（7月2日ごろ）です。",
      W + "半夏生は太陽黄経100°（7月2日ごろ）としています。", Q("7月2日ごろ")),
    A("n2", 1, 7, "hiduke", "9月1日ごろ：二百十日", "数字が入る名前です。", "二百十日は、立春から数えて210日目（9月1日ごろ）です。",
      W + "二百十日は立春から数えて210日目で、9月1日ごろとしています。", Q("9月1日ごろ")),
    A("d2", 1, 6, "hiduke", "夏は7月19日ごろから：土用", "1年に4回あります。", "夏の土用の入りは7月19日ごろです。",
      W + "夏の土用の入りは太陽黄経117°（7月19日ごろ）としています。", Q("夏は7月19日ごろに入る")),
    A("sy1", 1, 2, "kimari", "春分・秋分に近い戊の日：社日", "「つちのえ」の日で決まります。", "社日は、春分・秋分にもっとも近い戊（つちのえ）の日です。",
      W + "社日は春分・秋分にもっとも近い戊（つちのえ）の日としています。", Q("春分・秋分にいちばん近い戊（つちのえ）の日"), false),
    A("hi2", 1, 1, "kimari", "秋分を中日に7日間：彼岸", "春と秋に1回ずつあります。", "彼岸は、春分・秋分の前3日から後3日までの7日間です。",
      W + "彼岸は春分または秋分の前3日から後3日まで、計7日間としています。", Q("秋分の前3日から後3日までの7日間"), false),
    F("kikan", 1, "彼岸は7日間", "前3日と後3日に、真ん中の日を足します。", "彼岸は、春分・秋分の前3日から後3日までの7日間です。",
      W + "彼岸は春分または秋分の前3日から後3日まで、計7日間としています。",
      ["彼岸は何日間？", "春の彼岸。あわせて何日ある？", "秋の彼岸の長さは？"], "7日間", ["3日間", "5日間", "10日間", "14日間"], ["1日間", "2日間", "21日間", "30日間"]),
    F("chunichi", 1, "彼岸の真ん中は中日", "真ん中の日です。", "彼岸の初日は「入り」、真ん中は「中日」、最後は「明け」です。",
      W + "彼岸の初日を彼岸の入り、真ん中を中日（春分・秋分）、最後を明けとしています。",
      ["彼岸の真ん中の日の呼び名は？", "春分の日は、彼岸の何という日？", "彼岸の7日間の、真ん中の日は？"], "中日", ["入り", "明け", "社日", "節分"]),
    F("iri", 1, "彼岸の初日は入り", "始まる日です。", "彼岸の初日は「入り」、真ん中は「中日」、最後は「明け」です。",
      W + "彼岸の初日を彼岸の入りとしています。",
      ["彼岸の初日の呼び名は？", "彼岸の7日間の、さいしょの日は？", "彼岸が始まる日を何という？"], "彼岸の入り", ["彼岸の明け", "中日", "社日", "土用の入り"]),
    F("doyo4", 1, "土用は1年に4回", "立春・立夏・立秋・立冬の数です。", "土用は立春・立夏・立秋・立冬の前に1回ずつ、1年に4回あります。",
      W + "土用の入りは冬・春・夏・秋の4つがあり、立春・立夏・立秋・立冬の前の約18日間としています。",
      ["土用は1年に何回ある？", "1年のうち、土用は何回来る？", "土用の回数は、1年に？"], "4回", ["1回", "2回", "12回", "24回"], ["3回", "6回", "8回", "36回"]),
    F("teigi", 1, "雑節は季節の目印", "二十四節気とはべつのものです。", "雑節は、二十四節気のほかに季節の目印をまとめた呼び名です。",
      W + "雑節を、二十四節気のほかにこよみで季節を示す目印をまとめた呼び名としています。",
      ["雑節とは、何のこと？", "「雑節」という呼び名が指すものは？", "雑節の説明として正しいのは？"], "季節を知らせる目印",
      ["二十四節気の別名", "月の満ち欠けの名前", "国の祝日のまとめ", "旧暦の月の名前"]),
    // ---- むずかしい ----
    A("ny2", 2, 4, "kokei", "太陽黄経80°：入梅", "6月の雑節です。", "入梅は太陽黄経80°、半夏生は100°です。",
      W + "入梅は明治9年暦から太陽黄経80°（6月11日ごろ）としています。", Q("太陽黄経80°"), false),
    A("hg2", 2, 5, "kokei", "太陽黄経100°：半夏生", "7月の雑節です。", "入梅は太陽黄経80°、半夏生は100°です。",
      W + "半夏生は太陽黄経100°（7月2日ごろ）としています。", Q("太陽黄経100°"), false),
    A("d3", 2, 6, "kokei", "太陽黄経117°で入る：土用", "夏の終わりの約18日間です。", "夏の土用の入りは太陽黄経117°（7月19日ごろ）です。",
      W + "夏の土用の入りを太陽黄経117°（7月19日ごろ）としています。", Q("太陽黄経117°で入る"), false),
    A("b3", 2, 0, "setsumei", "もとは4つ：節分", "今は2月にだけあります。", "節分は、もとは立春・立夏・立秋・立冬の前日でした。",
      W + "節分は本来、立春・立夏・立秋・立冬の前日のことで、今は立春の前日だけが残るとしています。", Q("もとは1年に4回あり、今は1回だけ残る")),
    A("sy2", 2, 2, "setsumei", "戊の日：社日", "春と秋に1回ずつあります。", "社日は、春分・秋分にもっとも近い戊（つちのえ）の日です。",
      W + "社日は春分・秋分にもっとも近い戊（つちのえ）の日としています。", Q("戊（つちのえ）の日で決まる")),
    A("hi3", 2, 1, "setsumei", "入り・中日・明け：彼岸", "春と秋に1回ずつあります。", "彼岸の初日は「入り」、真ん中は「中日」、最後は「明け」です。",
      W + "彼岸の初日を彼岸の入り、真ん中を中日、最後を明けとしています。", Q("初日を「入り」、真ん中の日を「中日」という")),
    A("d4", 2, 6, "hiduke", "冬は1月17日ごろから：土用", "1年に4回あります。", "冬の土用の入りは1月17日ごろです。",
      W + "冬の土用の入りは太陽黄経297°（1月17日ごろ）としています。", Q("冬は1月17日ごろに入る")),
    F("meiji9", 2, "入梅は明治9年暦から80°", "明治のはじめのころです。", "入梅は、明治9年暦から太陽黄経80°で決めています。",
      W + "入梅は明治9年暦から太陽黄経80°としています。",
      ["入梅を太陽黄経80°で決めるようになったのは？", "今の入梅の決め方はいつから？", "入梅が太陽黄経80°になったのは、どの暦から？"], "明治9年暦から", ["明治元年の暦から", "大正元年の暦から", "昭和元年の暦から", "平成元年の暦から"]),
    F("doyo18", 2, "土用は約18日間", "2週間より少し長いです。", "土用は、立春・立夏・立秋・立冬の前の約18日間です。",
      W + "土用を立春・立夏・立秋・立冬の前の約18日間としています。",
      ["土用は、およそ何日間？", "土用の長さは？", "1回の土用は、どれくらい続く？"], "約18日間", ["約3日間", "約7日間", "約30日間", "約88日間"], ["約1日間", "約10日間", "約60日間", "約100日間"]),
    F("akidoyo", 2, "秋の土用は10月20日ごろ", "立冬の前です。", "土用の入りは冬1月17日・春4月17日・夏7月19日・秋10月20日ごろです。",
      W + "秋の土用の入りを太陽黄経207°（10月20日ごろ）としています。",
      ["秋の土用の入りは何月何日ごろ？", "秋の土用が始まるのはいつごろ？", "秋の土用の入りの日付は？"], "10月20日ごろ", ["1月17日ごろ", "4月17日ごろ", "7月19日ごろ", "9月1日ごろ"]),
    F("harudoyo", 2, "春の土用は4月17日ごろ", "立夏の前です。", "土用の入りは冬1月17日・春4月17日・夏7月19日・秋10月20日ごろです。",
      W + "春の土用の入りを太陽黄経27°（4月17日ごろ）としています。",
      ["春の土用の入りは何月何日ごろ？", "春の土用が始まるのはいつごろ？", "春の土用の入りの日付は？"], "4月17日ごろ", ["1月17日ごろ", "7月19日ごろ", "10月20日ごろ", "5月2日ごろ"]),
    F("tsuchinoe", 2, "戊の読みは「つちのえ」", "「つち」で始まります。", "社日の戊は「つちのえ」と読みます。",
      W + "社日を春分・秋分にもっとも近い戊（つちのえ）の日としています。",
      ["社日で使う「戊」の読みは？", "「戊の日」の戊は、どう読む？", "社日の決め方に出てくる戊の読み方は？"], "つちのえ", ["きのえ", "ひのえ", "かのえ", "みずのえ"]),
    F("moto4", 2, "節分はもとは4つ", "季節の始まりの数です。", "節分は、もとは立春・立夏・立秋・立冬の前日でした。",
      W + "節分は本来、立春・立夏・立秋・立冬の前日のことで、今は立春の前日だけが残るとしています。",
      ["節分は、もとは1年に何回あった？", "本来の節分の数は、1年に？", "もともとの節分は、1年にいくつ？"], "4回", ["1回", "2回", "12回", "24回"], ["3回", "6回", "8回", "36回"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "b1|2026-12-02:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = Object.prototype.hasOwnProperty.call(BY, kind) ? BY[kind] : null;
    if (!k) return null;
    FRESH = freshTag(tag, "2026-12-24");
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: k.grp ? GRP_WHY[k.grp] : "", src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // part:hardPick:begin（shared-workflows の template/parts/data/hardPick.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function hardPick(date, pool, extra, n) { const ord = (a) => a.slice().sort((x, y) => seedOf("hard-order:" + x) - seedOf("hard-order:" + y)), p = ord(pool), e = ord(extra || []); while (p.length < 2 * n && e.length) p.push(e.shift()); const s = (Math.floor(Date.parse(date) / 864e5) * n) % p.length; return Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(s + i) % p.length]); }
  // part:hardPick:end
  // 2026-12-24 から上級の種類は前の日と重ならないよう回して選ぶ（上級が前の日と同じ種類 63%。5種類から3つをでたらめに選ぶと6割重なる）。
  // 足りない種類は「ふつう」から足す。今日のむずかしい1問は上級の3種類のほかから選ぶ。過去の日の問題は変えない
  const HARD_ROT_FROM = "2026-12-24";
  const hardWin = (date) => hardPick(date, kindsOf(2), kindsOf(1), 3);
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, date >= HARD_ROT_FROM ? kindsOf(2).filter((x) => !hardWin(date).includes(x)) : kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  function hardTags(date) {
    if (date >= HARD_ROT_FROM) return hardWin(date).map((id, i) => `${id}|${date}:h${i}`);
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }

  const ZSY = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, TERMS, ORGS: TERMS, PAIR, MEDIA, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = ZSY; else root.ZSY = ZSY;
})(typeof self !== "undefined" ? self : this);
