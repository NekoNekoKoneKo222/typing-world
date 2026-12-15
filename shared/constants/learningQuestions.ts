import type { TypingQuestion } from '../types/index.js';
import { tokenizeReading } from '../typing/romajiEngine.js';

export const LEARNING_QUESTIONS: TypingQuestion[] = [
  {
    "id": "learn-v1-001",
    "display": "日本",
    "reading": "にほん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-002",
    "display": "中国",
    "reading": "ちゅうごく",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-003",
    "display": "韓国",
    "reading": "かんこく",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-004",
    "display": "インド",
    "reading": "いんど",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-005",
    "display": "タイ",
    "reading": "たい",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-006",
    "display": "ベトナム",
    "reading": "べとなむ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-007",
    "display": "フィリピン",
    "reading": "ふぃりぴん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-008",
    "display": "マレーシア",
    "reading": "まれーしあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-009",
    "display": "インドネシア",
    "reading": "いんどねしあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-010",
    "display": "シンガポール",
    "reading": "しんがぽーる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-011",
    "display": "ネパール",
    "reading": "ねぱーる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-012",
    "display": "モンゴル",
    "reading": "もんごる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-013",
    "display": "アメリカ",
    "reading": "あめりか",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-014",
    "display": "カナダ",
    "reading": "かなだ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-015",
    "display": "メキシコ",
    "reading": "めきしこ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-016",
    "display": "ブラジル",
    "reading": "ぶらじる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-017",
    "display": "アルゼンチン",
    "reading": "あるぜんちん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-018",
    "display": "チリ",
    "reading": "ちり",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-019",
    "display": "ペルー",
    "reading": "ぺるー",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-020",
    "display": "イギリス",
    "reading": "いぎりす",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-021",
    "display": "フランス",
    "reading": "ふらんす",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-022",
    "display": "ドイツ",
    "reading": "どいつ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-023",
    "display": "イタリア",
    "reading": "いたりあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-024",
    "display": "スペイン",
    "reading": "すぺいん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-025",
    "display": "ポルトガル",
    "reading": "ぽるとがる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-026",
    "display": "オランダ",
    "reading": "おらんだ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-027",
    "display": "ベルギー",
    "reading": "べるぎー",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-028",
    "display": "スイス",
    "reading": "すいす",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-029",
    "display": "オーストリア",
    "reading": "おーすとりあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-030",
    "display": "ギリシャ",
    "reading": "ぎりしゃ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-031",
    "display": "スウェーデン",
    "reading": "すうぇーでん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-032",
    "display": "ノルウェー",
    "reading": "のるうぇー",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-033",
    "display": "フィンランド",
    "reading": "ふぃんらんど",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-034",
    "display": "デンマーク",
    "reading": "でんまーく",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-035",
    "display": "ポーランド",
    "reading": "ぽーらんど",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-036",
    "display": "チェコ",
    "reading": "ちぇこ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-037",
    "display": "トルコ",
    "reading": "とるこ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-038",
    "display": "エジプト",
    "reading": "えじぷと",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-039",
    "display": "ケニア",
    "reading": "けにあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-040",
    "display": "モロッコ",
    "reading": "もろっこ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-041",
    "display": "オーストラリア",
    "reading": "おーすとらりあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-042",
    "display": "ニュージーランド",
    "reading": "にゅーじーらんど",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-043",
    "display": "南アフリカ",
    "reading": "みなみあふりか",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-044",
    "display": "アイスランド",
    "reading": "あいすらんど",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-045",
    "display": "ウクライナ",
    "reading": "うくらいな",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-046",
    "display": "アイルランド",
    "reading": "あいるらんど",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-047",
    "display": "北海道",
    "reading": "ほっかいどう",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-048",
    "display": "東京",
    "reading": "とうきょう",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-049",
    "display": "京都",
    "reading": "きょうと",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-050",
    "display": "沖縄",
    "reading": "おきなわ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-051",
    "display": "まぐろ",
    "reading": "まぐろ",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-052",
    "display": "サーモン",
    "reading": "さーもん",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-053",
    "display": "いくら",
    "reading": "いくら",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-054",
    "display": "たまご焼き",
    "reading": "たまごやき",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-055",
    "display": "えび天",
    "reading": "えびてん",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-056",
    "display": "鉄火巻き",
    "reading": "てっかまき",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-057",
    "display": "納豆巻き",
    "reading": "なっとうまき",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-058",
    "display": "味噌汁",
    "reading": "みそしる",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-059",
    "display": "焼きおにぎり",
    "reading": "やきおにぎり",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-060",
    "display": "カレーライス",
    "reading": "かれーらいす",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-061",
    "display": "チャーハン",
    "reading": "ちゃーはん",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-062",
    "display": "餃子",
    "reading": "ぎょうざ",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-063",
    "display": "オムライス",
    "reading": "おむらいす",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-064",
    "display": "焼きそば",
    "reading": "やきそば",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-065",
    "display": "たこ焼き",
    "reading": "たこやき",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-066",
    "display": "お好み焼き",
    "reading": "おこのみやき",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-067",
    "display": "抹茶アイス",
    "reading": "まっちゃあいす",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-068",
    "display": "チョコレート",
    "reading": "ちょこれーと",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-069",
    "display": "ショートケーキ",
    "reading": "しょーとけーき",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-070",
    "display": "メロンパン",
    "reading": "めろんぱん",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-071",
    "display": "フルーツサンド",
    "reading": "ふるーつさんど",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-072",
    "display": "りんごジュース",
    "reading": "りんごじゅーす",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-073",
    "display": "ハンバーグ",
    "reading": "はんばーぐ",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-074",
    "display": "冷やしうどん",
    "reading": "ひやしうどん",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-075",
    "display": "豚骨ラーメン",
    "reading": "とんこつらーめん",
    "category": "FOOD",
    "difficulty": 1
  },
  {
    "id": "learn-v1-076",
    "display": "三毛猫",
    "reading": "みけねこ",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-077",
    "display": "白い雲",
    "reading": "しろいくも",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-078",
    "display": "自転車",
    "reading": "じてんしゃ",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-079",
    "display": "図書館",
    "reading": "としょかん",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-080",
    "display": "水族館",
    "reading": "すいぞくかん",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-081",
    "display": "遊園地",
    "reading": "ゆうえんち",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-082",
    "display": "信号機",
    "reading": "しんごうき",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-083",
    "display": "新幹線",
    "reading": "しんかんせん",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-084",
    "display": "消しゴム",
    "reading": "けしごむ",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-085",
    "display": "鉛筆",
    "reading": "えんぴつ",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-086",
    "display": "目覚まし時計",
    "reading": "めざましどけい",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-087",
    "display": "冷蔵庫",
    "reading": "れいぞうこ",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-088",
    "display": "洗濯機",
    "reading": "せんたくき",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-089",
    "display": "望遠鏡",
    "reading": "ぼうえんきょう",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-090",
    "display": "顕微鏡",
    "reading": "けんびきょう",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-091",
    "display": "光合成",
    "reading": "こうごうせい",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-092",
    "display": "地球儀",
    "reading": "ちきゅうぎ",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-093",
    "display": "流れ星",
    "reading": "ながれぼし",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-094",
    "display": "虹",
    "reading": "にじ",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-095",
    "display": "体育館",
    "reading": "たいいくかん",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-096",
    "display": "運動会",
    "reading": "うんどうかい",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-097",
    "display": "文化祭",
    "reading": "ぶんかさい",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-098",
    "display": "修学旅行",
    "reading": "しゅうがくりょこう",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-099",
    "display": "交差点",
    "reading": "こうさてん",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-100",
    "display": "電気信号",
    "reading": "でんきしんごう",
    "category": "DAILY",
    "difficulty": 1
  },
  {
    "id": "learn-v1-101",
    "display": "猫が窓辺で昼寝する",
    "reading": "ねこがまどべでひるねする",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-102",
    "display": "宿題を机の上に置く",
    "reading": "しゅくだいをつくえのうえにおく",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-103",
    "display": "駅まで自転車で向かう",
    "reading": "えきまでじてんしゃでむかう",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-104",
    "display": "雨が降る前に帰ろう",
    "reading": "あめがふるまえにかえろう",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-105",
    "display": "忘れ物を取りに戻った",
    "reading": "わすれものをとりにもどった",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-106",
    "display": "今日の給食はカレー",
    "reading": "きょうのきゅうしょくはかれー",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-107",
    "display": "時計の針が止まっている",
    "reading": "とけいのはりがとまっている",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-108",
    "display": "休み時間に友達と遊ぶ",
    "reading": "やすみじかんにともだちとあそぶ",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-109",
    "display": "冷蔵庫にプリンがある",
    "reading": "れいぞうこにぷりんがある",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-110",
    "display": "図書館で本を借りる",
    "reading": "としょかんでほんをかりる",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-111",
    "display": "猫に椅子を取られた",
    "reading": "ねこにいすをとられた",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-112",
    "display": "空に大きな虹が出た",
    "reading": "そらにおおきなにじがでた",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-113",
    "display": "筆箱を家に忘れた",
    "reading": "ふでばこをいえにわすれた",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-114",
    "display": "靴下が片方見つからない",
    "reading": "くつしたがかたほうみつからない",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-115",
    "display": "夜空に流れ星を探す",
    "reading": "よぞらにながれぼしをさがす",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-116",
    "display": "電車の窓から海が見える",
    "reading": "でんしゃのまどからうみがみえる",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-117",
    "display": "明日は早起きする予定",
    "reading": "あしたははやおきするよてい",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-118",
    "display": "冬の朝は布団が恋しい",
    "reading": "ふゆのあさはふとんがこいしい",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-119",
    "display": "花火の音が遠くから聞こえる",
    "reading": "はなびのおとがとおくからきこえる",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-120",
    "display": "もう一度だけゲームをする",
    "reading": "もういちどだけげーむをする",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v1-121",
    "display": "最後の一皿を注文する",
    "reading": "さいごのひとさらをちゅうもんする",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-122",
    "display": "わさびを少しだけつける",
    "reading": "わさびをすこしだけつける",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-123",
    "display": "お茶を飲んでひと休み",
    "reading": "おちゃをのんでひとやすみ",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-124",
    "display": "焼きたてのパンが並ぶ",
    "reading": "やきたてのぱんがならぶ",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-125",
    "display": "カレーにチーズをのせる",
    "reading": "かれーにちーずをのせる",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-126",
    "display": "お弁当のふたを開ける",
    "reading": "おべんとうのふたをあける",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-127",
    "display": "お寿司を一口で食べる",
    "reading": "おすしをひとくちでたべる",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-128",
    "display": "甘い香りが台所に広がる",
    "reading": "あまいかおりがだいどころにひろがる",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-129",
    "display": "冷たい麦茶を飲み干す",
    "reading": "つめたいむぎちゃをのみほす",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-130",
    "display": "大きなエビフライを発見",
    "reading": "おおきなえびふらいをはっけん",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v1-131",
    "display": "分からない問題は教科書を開いてもう一度考える",
    "reading": "わからないもんだいはきょうかしょをひらいてもういちどかんがえる",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-132",
    "display": "植物は光を利用して養分をつくる",
    "reading": "しょくぶつはひかりをりようしてようぶんをつくる",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-133",
    "display": "地球は太陽の周りを公転している",
    "reading": "ちきゅうはたいようのまわりをこうてんしている",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-134",
    "display": "キーボードを見ずに入力できるように練習する",
    "reading": "きーぼーどをみずににゅうりょくできるようにれんしゅうする",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-135",
    "display": "正確に入力してから少しずつ速度を上げよう",
    "reading": "せいかくににゅうりょくしてからすこしずつそくどをあげよう",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-136",
    "display": "歴史の授業で昔の人々の暮らしを学んだ",
    "reading": "れきしのじゅぎょうでむかしのひとびとのくらしをまなんだ",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-137",
    "display": "地図帳を開いて世界の国々を調べてみよう",
    "reading": "ちずちょうをひらいてせかいのくにぐにをしらべてみよう",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-138",
    "display": "理科室で顕微鏡を使って小さな生き物を観察する",
    "reading": "りかしつでけんびきょうをつかってちいさないきものをかんさつする",
    "category": "SCHOOL",
    "difficulty": 3
  },
  {
    "id": "learn-v1-139",
    "display": "目覚まし時計が鳴る前に猫が起こしに来た",
    "reading": "めざましどけいがなるまえにねこがおこしにきた",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-140",
    "display": "休日はお気に入りの本を読みながらのんびり過ごす",
    "reading": "きゅうじつはおきにいりのほんをよみながらのんびりすごす",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-141",
    "display": "買い物に出かけたのに財布を家に忘れてしまった",
    "reading": "かいものにでかけたのにさいふをいえにわすれてしまった",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-142",
    "display": "新幹線の窓から見える景色を写真に収めた",
    "reading": "しんかんせんのまどからみえるけしきをしゃしんにおさめた",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-143",
    "display": "夕焼けの空を眺めながらゆっくり家まで歩いた",
    "reading": "ゆうやけのそらをながめながらゆっくりいえまであるいた",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-144",
    "display": "お腹が空いたので温かい味噌汁とご飯を用意した",
    "reading": "おなかがすいたのであたたかいみそしるとごはんをよういした",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-145",
    "display": "冷蔵庫を開けたら楽しみにしていたプリンが消えていた",
    "reading": "れいぞうこをあけたらたのしみにしていたぷりんがきえていた",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-146",
    "display": "雨の日は窓に当たる雨粒の音を聞きながら眠る",
    "reading": "あめのひはまどにあたるあまつぶのおとをききながらねむる",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-147",
    "display": "お店の前を通ると焼きたてのパンの香りがした",
    "reading": "おみせのまえをとおるとやきたてのぱんのかおりがした",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-148",
    "display": "友達と公園で待ち合わせをしてから買い物に行った",
    "reading": "ともだちとこうえんでまちあわせをしてからかいものにいった",
    "category": "DAILY",
    "difficulty": 3
  },
  {
    "id": "learn-v1-149",
    "display": "猿も木から落ちる",
    "reading": "さるもきからおちる",
    "category": "PROVERB",
    "difficulty": 2
  },
  {
    "id": "learn-v1-150",
    "display": "七転び八起き",
    "reading": "ななころびやおき",
    "category": "PROVERB",
    "difficulty": 2
  },
  {
    "id": "learn-v1-151",
    "display": "石の上にも三年",
    "reading": "いしのうえにもさんねん",
    "category": "PROVERB",
    "difficulty": 2
  },
  {
    "id": "learn-v1-152",
    "display": "急がば回れ",
    "reading": "いそがばまわれ",
    "category": "PROVERB",
    "difficulty": 2
  },
  {
    "id": "learn-v1-153",
    "display": "花より団子",
    "reading": "はなよりだんご",
    "category": "PROVERB",
    "difficulty": 2
  },
  {
    "id": "learn-v1-154",
    "display": "猫に小判",
    "reading": "ねこにこばん",
    "category": "PROVERB",
    "difficulty": 2
  },
  {
    "id": "learn-v1-155",
    "display": "灯台下暗し",
    "reading": "とうだいもとくらし",
    "category": "PROVERB",
    "difficulty": 2
  },
  {
    "id": "learn-v1-156",
    "display": "二兎を追う者は一兎をも得ず",
    "reading": "にとをおうものはいっとをもえず",
    "category": "PROVERB",
    "difficulty": 2
  }
];

export function shuffleQuestions<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function selectLearningQuestions(source: TypingQuestion[], mode: string, weakKeys: Record<string, number>): TypingQuestion[] {
  let pool = [...source];
  const keys = (q: TypingQuestion) => tokenizeReading(q.reading).map(t => t.options[0]).join('');
  if (mode === 'WORD') pool = pool.filter(q => q.difficulty === 1);
  if (mode === 'SENTENCE') pool = pool.filter(q => q.difficulty >= 2 && q.reading.length >= 10);
  if (!pool.length) pool = [...source];
  const shuffled = shuffleQuestions(pool);
  if (mode === 'WEAK_POINT') {
    const weak = Object.entries(weakKeys).filter(([k,v]) => /^[a-z]$/i.test(k) && v > 0).sort((a,b) => b[1]-a[1]).slice(0,5);
    const score = (q: TypingQuestion) => { const text = keys(q); return weak.reduce((sum,[key,weight]) => sum + Math.min(20, weight) * [...text].filter(c=>c===key.toLowerCase()).length,0); };
    return shuffled.map(q=>({q,score:score(q)})).sort((a,b)=>b.score-a.score).map(x=>x.q);
  }
  return shuffled;
}
