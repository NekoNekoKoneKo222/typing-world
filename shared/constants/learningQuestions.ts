import type { TypingQuestion } from '../types/index.js';
import { tokenizeReading } from '../typing/romajiEngine.js';

export const ACADEMY_QUESTIONS: TypingQuestion[] = [
  {
    "id": "learn-v2-001",
    "display": "青森県",
    "reading": "あおもりけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-002",
    "display": "岩手県",
    "reading": "いわてけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-003",
    "display": "宮城県",
    "reading": "みやぎけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-004",
    "display": "秋田県",
    "reading": "あきたけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-005",
    "display": "山形県",
    "reading": "やまがたけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-006",
    "display": "福島県",
    "reading": "ふくしまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-007",
    "display": "茨城県",
    "reading": "いばらきけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-008",
    "display": "栃木県",
    "reading": "とちぎけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-009",
    "display": "群馬県",
    "reading": "ぐんまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-010",
    "display": "埼玉県",
    "reading": "さいたまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-011",
    "display": "千葉県",
    "reading": "ちばけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-012",
    "display": "東京都",
    "reading": "とうきょうと",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-013",
    "display": "神奈川県",
    "reading": "かながわけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-014",
    "display": "新潟県",
    "reading": "にいがたけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-015",
    "display": "富山県",
    "reading": "とやまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-016",
    "display": "石川県",
    "reading": "いしかわけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-017",
    "display": "福井県",
    "reading": "ふくいけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-018",
    "display": "山梨県",
    "reading": "やまなしけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-019",
    "display": "長野県",
    "reading": "ながのけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-020",
    "display": "岐阜県",
    "reading": "ぎふけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-021",
    "display": "静岡県",
    "reading": "しずおかけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-022",
    "display": "愛知県",
    "reading": "あいちけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-023",
    "display": "三重県",
    "reading": "みえけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-024",
    "display": "滋賀県",
    "reading": "しがけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-025",
    "display": "京都府",
    "reading": "きょうとふ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-026",
    "display": "大阪府",
    "reading": "おおさかふ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-027",
    "display": "兵庫県",
    "reading": "ひょうごけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-028",
    "display": "奈良県",
    "reading": "ならけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-029",
    "display": "和歌山県",
    "reading": "わかやまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-030",
    "display": "鳥取県",
    "reading": "とっとりけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-031",
    "display": "島根県",
    "reading": "しまねけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-032",
    "display": "岡山県",
    "reading": "おかやまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-033",
    "display": "広島県",
    "reading": "ひろしまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-034",
    "display": "山口県",
    "reading": "やまぐちけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-035",
    "display": "徳島県",
    "reading": "とくしまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-036",
    "display": "香川県",
    "reading": "かがわけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-037",
    "display": "愛媛県",
    "reading": "えひめけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-038",
    "display": "高知県",
    "reading": "こうちけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-039",
    "display": "福岡県",
    "reading": "ふくおかけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-040",
    "display": "佐賀県",
    "reading": "さがけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-041",
    "display": "長崎県",
    "reading": "ながさきけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-042",
    "display": "熊本県",
    "reading": "くまもとけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-043",
    "display": "大分県",
    "reading": "おおいたけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-044",
    "display": "宮崎県",
    "reading": "みやざきけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-045",
    "display": "鹿児島県",
    "reading": "かごしまけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-046",
    "display": "沖縄県",
    "reading": "おきなわけん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-047",
    "display": "スリランカ",
    "reading": "すりらんか",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-048",
    "display": "バングラデシュ",
    "reading": "ばんぐらでしゅ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-049",
    "display": "パキスタン",
    "reading": "ぱきすたん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-050",
    "display": "ブータン",
    "reading": "ぶーたん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-051",
    "display": "カンボジア",
    "reading": "かんぼじあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-052",
    "display": "ラオス",
    "reading": "らおす",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-053",
    "display": "ミャンマー",
    "reading": "みゃんまー",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-054",
    "display": "カザフスタン",
    "reading": "かざふすたん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-055",
    "display": "ウズベキスタン",
    "reading": "うずべきすたん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-056",
    "display": "サウジアラビア",
    "reading": "さうじあらびあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-057",
    "display": "イラン",
    "reading": "いらん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-058",
    "display": "イラク",
    "reading": "いらく",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-059",
    "display": "ヨルダン",
    "reading": "よるだん",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-060",
    "display": "カタール",
    "reading": "かたーる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-061",
    "display": "エチオピア",
    "reading": "えちおぴあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-062",
    "display": "タンザニア",
    "reading": "たんざにあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-063",
    "display": "ガーナ",
    "reading": "がーな",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-064",
    "display": "ナイジェリア",
    "reading": "ないじぇりあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-065",
    "display": "マダガスカル",
    "reading": "まだがすかる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-066",
    "display": "セネガル",
    "reading": "せねがる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-067",
    "display": "チュニジア",
    "reading": "ちゅにじあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-068",
    "display": "アルジェリア",
    "reading": "あるじぇりあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-069",
    "display": "ルーマニア",
    "reading": "るーまにあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-070",
    "display": "ブルガリア",
    "reading": "ぶるがりあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-071",
    "display": "ハンガリー",
    "reading": "はんがりー",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-072",
    "display": "クロアチア",
    "reading": "くろあちあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-073",
    "display": "スロバキア",
    "reading": "すろばきあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-074",
    "display": "スロベニア",
    "reading": "すろべにあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-075",
    "display": "エストニア",
    "reading": "えすとにあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-076",
    "display": "ラトビア",
    "reading": "らとびあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-077",
    "display": "リトアニア",
    "reading": "りとあにあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-078",
    "display": "コロンビア",
    "reading": "ころんびあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-079",
    "display": "エクアドル",
    "reading": "えくあどる",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-080",
    "display": "ボリビア",
    "reading": "ぼりびあ",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-081",
    "display": "パラグアイ",
    "reading": "ぱらぐあい",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-082",
    "display": "ウルグアイ",
    "reading": "うるぐあい",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-083",
    "display": "コスタリカ",
    "reading": "こすたりか",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-084",
    "display": "パナマ",
    "reading": "ぱなま",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-085",
    "display": "ジャマイカ",
    "reading": "じゃまいか",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-086",
    "display": "フィジー",
    "reading": "ふぃじー",
    "category": "GEOGRAPHY",
    "difficulty": 1
  },
  {
    "id": "learn-v2-087",
    "display": "二酸化炭素",
    "reading": "にさんかたんそ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-088",
    "display": "酸素",
    "reading": "さんそ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-089",
    "display": "水素",
    "reading": "すいそ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-090",
    "display": "窒素",
    "reading": "ちっそ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-091",
    "display": "電磁誘導",
    "reading": "でんじゆうどう",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-092",
    "display": "磁力",
    "reading": "じりょく",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-093",
    "display": "摩擦力",
    "reading": "まさつりょく",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-094",
    "display": "重力",
    "reading": "じゅうりょく",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-095",
    "display": "浮力",
    "reading": "ふりょく",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-096",
    "display": "火山",
    "reading": "かざん",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-097",
    "display": "地震",
    "reading": "じしん",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-098",
    "display": "地層",
    "reading": "ちそう",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-099",
    "display": "堆積岩",
    "reading": "たいせきがん",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-100",
    "display": "火成岩",
    "reading": "かせいがん",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-101",
    "display": "偏西風",
    "reading": "へんせいふう",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-102",
    "display": "積乱雲",
    "reading": "せきらんうん",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-103",
    "display": "気圧",
    "reading": "きあつ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-104",
    "display": "水蒸気",
    "reading": "すいじょうき",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-105",
    "display": "蒸発",
    "reading": "じょうはつ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-106",
    "display": "凝結",
    "reading": "ぎょうけつ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-107",
    "display": "細胞",
    "reading": "さいぼう",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-108",
    "display": "葉緑体",
    "reading": "ようりょくたい",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-109",
    "display": "染色体",
    "reading": "せんしょくたい",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-110",
    "display": "消化酵素",
    "reading": "しょうかこうそ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-111",
    "display": "毛細血管",
    "reading": "もうさいけっかん",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-112",
    "display": "反射",
    "reading": "はんしゃ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-113",
    "display": "屈折",
    "reading": "くっせつ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-114",
    "display": "振動",
    "reading": "しんどう",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-115",
    "display": "直列回路",
    "reading": "ちょくれつかいろ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-116",
    "display": "並列回路",
    "reading": "へいれつかいろ",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-117",
    "display": "太陽系",
    "reading": "たいようけい",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-118",
    "display": "天体観測",
    "reading": "てんたいかんそく",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-119",
    "display": "皆既月食",
    "reading": "かいきげっしょく",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-120",
    "display": "水星",
    "reading": "すいせい",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-121",
    "display": "木星",
    "reading": "もくせい",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-122",
    "display": "土星",
    "reading": "どせい",
    "category": "SCIENCE",
    "difficulty": 1
  },
  {
    "id": "learn-v2-123",
    "display": "縄文時代",
    "reading": "じょうもんじだい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-124",
    "display": "弥生時代",
    "reading": "やよいじだい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-125",
    "display": "古墳時代",
    "reading": "こふんじだい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-126",
    "display": "奈良時代",
    "reading": "ならじだい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-127",
    "display": "平安時代",
    "reading": "へいあんじだい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-128",
    "display": "鎌倉幕府",
    "reading": "かまくらばくふ",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-129",
    "display": "室町幕府",
    "reading": "むろまちばくふ",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-130",
    "display": "江戸幕府",
    "reading": "えどばくふ",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-131",
    "display": "明治維新",
    "reading": "めいじいしん",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-132",
    "display": "参勤交代",
    "reading": "さんきんこうたい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-133",
    "display": "大化の改新",
    "reading": "たいかのかいしん",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-134",
    "display": "聖徳太子",
    "reading": "しょうとくたいし",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-135",
    "display": "源頼朝",
    "reading": "みなもとのよりとも",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-136",
    "display": "徳川家康",
    "reading": "とくがわいえやす",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-137",
    "display": "伊能忠敬",
    "reading": "いのうただたか",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-138",
    "display": "三権分立",
    "reading": "さんけんぶんりつ",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-139",
    "display": "国民主権",
    "reading": "こくみんしゅけん",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-140",
    "display": "基本的人権",
    "reading": "きほんてきじんけん",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-141",
    "display": "地方自治",
    "reading": "ちほうじち",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-142",
    "display": "国会議事堂",
    "reading": "こっかいぎじどう",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-143",
    "display": "裁判所",
    "reading": "さいばんしょ",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-144",
    "display": "選挙権",
    "reading": "せんきょけん",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-145",
    "display": "貿易",
    "reading": "ぼうえき",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-146",
    "display": "輸出",
    "reading": "ゆしゅつ",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-147",
    "display": "輸入",
    "reading": "ゆにゅう",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-148",
    "display": "産業革命",
    "reading": "さんぎょうかくめい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-149",
    "display": "工業地帯",
    "reading": "こうぎょうちたい",
    "category": "SOCIAL",
    "difficulty": 1
  },
  {
    "id": "learn-v2-150",
    "display": "一石二鳥",
    "reading": "いっせきにちょう",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-151",
    "display": "試行錯誤",
    "reading": "しこうさくご",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-152",
    "display": "温故知新",
    "reading": "おんこちしん",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-153",
    "display": "起死回生",
    "reading": "きしかいせい",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-154",
    "display": "一期一会",
    "reading": "いちごいちえ",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-155",
    "display": "以心伝心",
    "reading": "いしんでんしん",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-156",
    "display": "十人十色",
    "reading": "じゅうにんといろ",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-157",
    "display": "有言実行",
    "reading": "ゆうげんじっこう",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-158",
    "display": "前途洋々",
    "reading": "ぜんとようよう",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-159",
    "display": "自業自得",
    "reading": "じごうじとく",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-160",
    "display": "因果応報",
    "reading": "いんがおうほう",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-161",
    "display": "臨機応変",
    "reading": "りんきおうへん",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-162",
    "display": "切磋琢磨",
    "reading": "せっさたくま",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-163",
    "display": "百発百中",
    "reading": "ひゃっぱつひゃくちゅう",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-164",
    "display": "意気投合",
    "reading": "いきとうごう",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-165",
    "display": "大器晩成",
    "reading": "たいきばんせい",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-166",
    "display": "勇往邁進",
    "reading": "ゆうおうまいしん",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-167",
    "display": "千差万別",
    "reading": "せんさばんべつ",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-168",
    "display": "順風満帆",
    "reading": "じゅんぷうまんぱん",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-169",
    "display": "電光石火",
    "reading": "でんこうせっか",
    "category": "PROVERB",
    "difficulty": 1
  },
  {
    "id": "learn-v2-170",
    "display": "apple",
    "reading": "apple",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-171",
    "display": "banana",
    "reading": "banana",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-172",
    "display": "orange",
    "reading": "orange",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-173",
    "display": "lemon",
    "reading": "lemon",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-174",
    "display": "grape",
    "reading": "grape",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-175",
    "display": "peach",
    "reading": "peach",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-176",
    "display": "cherry",
    "reading": "cherry",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-177",
    "display": "water",
    "reading": "water",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-178",
    "display": "bread",
    "reading": "bread",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-179",
    "display": "rice",
    "reading": "rice",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-180",
    "display": "milk",
    "reading": "milk",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-181",
    "display": "cheese",
    "reading": "cheese",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-182",
    "display": "sugar",
    "reading": "sugar",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-183",
    "display": "school",
    "reading": "school",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-184",
    "display": "teacher",
    "reading": "teacher",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-185",
    "display": "student",
    "reading": "student",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-186",
    "display": "pencil",
    "reading": "pencil",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-187",
    "display": "notebook",
    "reading": "notebook",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-188",
    "display": "library",
    "reading": "library",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-189",
    "display": "computer",
    "reading": "computer",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-190",
    "display": "keyboard",
    "reading": "keyboard",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-191",
    "display": "mouse",
    "reading": "mouse",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-192",
    "display": "screen",
    "reading": "screen",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-193",
    "display": "window",
    "reading": "window",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-194",
    "display": "garden",
    "reading": "garden",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-195",
    "display": "flower",
    "reading": "flower",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-196",
    "display": "forest",
    "reading": "forest",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-197",
    "display": "mountain",
    "reading": "mountain",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-198",
    "display": "river",
    "reading": "river",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-199",
    "display": "ocean",
    "reading": "ocean",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-200",
    "display": "cloud",
    "reading": "cloud",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-201",
    "display": "rain",
    "reading": "rain",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-202",
    "display": "snow",
    "reading": "snow",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-203",
    "display": "sunshine",
    "reading": "sunshine",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-204",
    "display": "animal",
    "reading": "animal",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-205",
    "display": "rabbit",
    "reading": "rabbit",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-206",
    "display": "tiger",
    "reading": "tiger",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-207",
    "display": "elephant",
    "reading": "elephant",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-208",
    "display": "penguin",
    "reading": "penguin",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-209",
    "display": "dolphin",
    "reading": "dolphin",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-210",
    "display": "friend",
    "reading": "friend",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-211",
    "display": "family",
    "reading": "family",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-212",
    "display": "music",
    "reading": "music",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-213",
    "display": "science",
    "reading": "science",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-214",
    "display": "history",
    "reading": "history",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-215",
    "display": "english",
    "reading": "english",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-216",
    "display": "japan",
    "reading": "japan",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-217",
    "display": "world",
    "reading": "world",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-218",
    "display": "future",
    "reading": "future",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-219",
    "display": "practice",
    "reading": "practice",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-220",
    "display": "question",
    "reading": "question",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-221",
    "display": "answer",
    "reading": "answer",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-222",
    "display": "quick",
    "reading": "quick",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-223",
    "display": "jump",
    "reading": "jump",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-224",
    "display": "quiet",
    "reading": "quiet",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-225",
    "display": "yellow",
    "reading": "yellow",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-226",
    "display": "purple",
    "reading": "purple",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-227",
    "display": "zebra",
    "reading": "zebra",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-228",
    "display": "example",
    "reading": "example",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-229",
    "display": "exercise",
    "reading": "exercise",
    "category": "ENGLISH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-230",
    "display": "HTML",
    "reading": "html",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-231",
    "display": "CSS",
    "reading": "css",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-232",
    "display": "JavaScript",
    "reading": "javascript",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-233",
    "display": "TypeScript",
    "reading": "typescript",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-234",
    "display": "Python",
    "reading": "python",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-235",
    "display": "Scratch",
    "reading": "scratch",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-236",
    "display": "Unity",
    "reading": "unity",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-237",
    "display": "GitHub",
    "reading": "github",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-238",
    "display": "JSON",
    "reading": "json",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-239",
    "display": "HTTP",
    "reading": "http",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-240",
    "display": "URL",
    "reading": "url",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-241",
    "display": "CPU",
    "reading": "cpu",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-242",
    "display": "GPU",
    "reading": "gpu",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-243",
    "display": "RAM",
    "reading": "ram",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-244",
    "display": "変数",
    "reading": "へんすう",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-245",
    "display": "関数",
    "reading": "かんすう",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-246",
    "display": "配列",
    "reading": "はいれつ",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-247",
    "display": "条件分岐",
    "reading": "じょうけんぶんき",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-248",
    "display": "繰り返し",
    "reading": "くりかえし",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-249",
    "display": "アルゴリズム",
    "reading": "あるごりずむ",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-250",
    "display": "プログラム",
    "reading": "ぷろぐらむ",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-251",
    "display": "デバッグ",
    "reading": "でばっぐ",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-252",
    "display": "ファイル",
    "reading": "ふぁいる",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-253",
    "display": "フォルダ",
    "reading": "ふぉるだ",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-254",
    "display": "データベース",
    "reading": "でーたべーす",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-255",
    "display": "インターネット",
    "reading": "いんたーねっと",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-256",
    "display": "バックアップ",
    "reading": "ばっくあっぷ",
    "category": "TECH",
    "difficulty": 1
  },
  {
    "id": "learn-v2-257",
    "display": "1234567890",
    "reading": "1234567890",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-258",
    "display": "0987654321",
    "reading": "0987654321",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-259",
    "display": "123-456",
    "reading": "123-456",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-260",
    "display": "2026",
    "reading": "2026",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-261",
    "display": "3.14159",
    "reading": "3.14159",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-262",
    "display": "0.12345",
    "reading": "0.12345",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-263",
    "display": "987654",
    "reading": "987654",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-264",
    "display": "246810",
    "reading": "246810",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-265",
    "display": "13579",
    "reading": "13579",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-266",
    "display": "12,345",
    "reading": "12,345",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-267",
    "display": "98,765",
    "reading": "98,765",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-268",
    "display": "qwerty",
    "reading": "qwerty",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-269",
    "display": "uiop",
    "reading": "uiop",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-270",
    "display": "zxcvbnm",
    "reading": "zxcvbnm",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-271",
    "display": "a1b2c3",
    "reading": "a1b2c3",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-272",
    "display": "x9y8z7",
    "reading": "x9y8z7",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-273",
    "display": "hello!",
    "reading": "hello!",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-274",
    "display": "why?",
    "reading": "why?",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-275",
    "display": "abc-def",
    "reading": "abc-def",
    "category": "KEYS",
    "difficulty": 1
  },
  {
    "id": "learn-v2-276",
    "display": "焼きたてのピザを切り分ける",
    "reading": "やきたてのぴざをきりわける",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-277",
    "display": "回転寿司で好きなネタを選ぶ",
    "reading": "かいてんずしですきなねたをえらぶ",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-278",
    "display": "お味噌汁のおかわりを頼む",
    "reading": "おみそしるのおかわりをたのむ",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-279",
    "display": "アイスが溶ける前に食べる",
    "reading": "あいすがとけるまえにたべる",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-280",
    "display": "たっぷり野菜をサラダにする",
    "reading": "たっぷりやさいをさらだにする",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-281",
    "display": "熱々のたこ焼きに注意する",
    "reading": "あつあつのたこやきにちゅういする",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-282",
    "display": "明太子のおにぎりを選ぶ",
    "reading": "めんたいこのおにぎりをえらぶ",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-283",
    "display": "最後の餃子を友達に譲る",
    "reading": "さいごのぎょうざをともだちにゆずる",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-284",
    "display": "ふわふわのパンケーキを焼く",
    "reading": "ふわふわのぱんけーきをやく",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-285",
    "display": "冷たいプリンを楽しみに帰る",
    "reading": "つめたいぷりんをたのしみにかえる",
    "category": "FOOD",
    "difficulty": 2
  },
  {
    "id": "learn-v2-286",
    "display": "猫が宿題の上に座った",
    "reading": "ねこがしゅくだいのうえにすわった",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-287",
    "display": "消しゴムが机の下に逃げた",
    "reading": "けしごむがつくえのしたににげた",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-288",
    "display": "靴ひもを結んで出発する",
    "reading": "くつひもをむすんでしゅっぱつする",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-289",
    "display": "雨の日にはお気に入りの傘",
    "reading": "あめのひにはおきにいりのかさ",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-290",
    "display": "駅のホームで電車を待つ",
    "reading": "えきのほーむででんしゃをまつ",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-291",
    "display": "風が強くて帽子が飛んだ",
    "reading": "かぜがつよくてぼうしがとんだ",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-292",
    "display": "猫が箱に入って出てこない",
    "reading": "ねこがはこにはいってでてこない",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-293",
    "display": "机の引き出しを片付ける",
    "reading": "つくえのひきだしをかたづける",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-294",
    "display": "朝ご飯を食べて学校へ行く",
    "reading": "あさごはんをたべてがっこうへいく",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-295",
    "display": "放課後に図書室へ寄り道する",
    "reading": "ほうかごにとしょしつへよりみちする",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-296",
    "display": "窓の外で小鳥が鳴いている",
    "reading": "まどのそとでことりがないている",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-297",
    "display": "ペンを探したら手に持っていた",
    "reading": "ぺんをさがしたらてにもっていた",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-298",
    "display": "今日は猫の写真がよく撮れた",
    "reading": "きょうはねこのしゃしんがよくとれた",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-299",
    "display": "公園で四つ葉のクローバーを探す",
    "reading": "こうえんでよつばのくろーばーをさがす",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-300",
    "display": "お風呂上がりに水を飲む",
    "reading": "おふろあがりにみずをのむ",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-301",
    "display": "自分の記録を少しずつ更新する",
    "reading": "じぶんのきろくをすこしずつこうしんする",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-302",
    "display": "月曜日の朝は少し眠たい",
    "reading": "げつようびのあさはすこしねむたい",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-303",
    "display": "新しいノートに名前を書く",
    "reading": "あたらしいのーとになまえをかく",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-304",
    "display": "友達と駅前で待ち合わせる",
    "reading": "ともだちとえきまえでまちあわせる",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-305",
    "display": "猫がキーボードを占領した",
    "reading": "ねこがきーぼーどをせんりょうした",
    "category": "DAILY",
    "difficulty": 2
  },
  {
    "id": "learn-v2-306",
    "display": "good morning",
    "reading": "good morning",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-307",
    "display": "have a nice day",
    "reading": "have a nice day",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-308",
    "display": "i like cats",
    "reading": "i like cats",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-309",
    "display": "open the window",
    "reading": "open the window",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-310",
    "display": "read a book",
    "reading": "read a book",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-311",
    "display": "play the piano",
    "reading": "play the piano",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-312",
    "display": "practice every day",
    "reading": "practice every day",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-313",
    "display": "never give up",
    "reading": "never give up",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-314",
    "display": "thank you very much",
    "reading": "thank you very much",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-315",
    "display": "where is the library",
    "reading": "where is the library",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-316",
    "display": "see you tomorrow",
    "reading": "see you tomorrow",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-317",
    "display": "take your time",
    "reading": "take your time",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-318",
    "display": "the sky is blue",
    "reading": "the sky is blue",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-319",
    "display": "my favorite food",
    "reading": "my favorite food",
    "category": "ENGLISH",
    "difficulty": 2
  },
  {
    "id": "learn-v2-320",
    "display": "let us learn together",
    "reading": "let us learn together",
    "category": "ENGLISH",
    "difficulty": 2
  }
];

export function isJapaneseQuestion(q:Pick<TypingQuestion,'display'|'reading'|'category'>):boolean {
  // Japanese prompts only: exclude English, raw numbers and key/symbol drills from mixed pools.
  return q.category!=='ENGLISH' && q.category!=='KEYS' && !!q.display.trim() && !!q.reading.trim() && !/[a-z0-9]/i.test(q.display.normalize('NFKC')) && !/[a-z0-9]/i.test(q.reading.normalize('NFKC'));
}
const ALL_LEARNING_QUESTIONS: TypingQuestion[] = [
  ...ACADEMY_QUESTIONS,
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

export const LEARNING_QUESTIONS=ALL_LEARNING_QUESTIONS.filter(isJapaneseQuestion);

export function shuffleQuestions<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function selectLearningQuestions(source: TypingQuestion[], mode: string, weakKeys: Record<string, number>): TypingQuestion[] {
  const allowed=source.filter(isJapaneseQuestion);
  let pool = [...allowed];
  if(mode==='EXAM')pool=pool.filter(q=>q.difficulty<=2 && !['KEYS','ENGLISH','TECH'].includes(q.category) && q.reading.length>=4);
  const keys = (q: TypingQuestion) => tokenizeReading(q.reading).map(t => t.options[0]).join('');
  if (mode === 'WORD') pool = pool.filter(q => q.difficulty === 1);
  if (mode === 'SENTENCE') pool = pool.filter(q => q.difficulty >= 2 && q.reading.length >= 10);
  if (!pool.length) pool = mode==='EXAM'?[]:[...allowed];
  const shuffled = shuffleQuestions(pool);
  if (mode === 'WEAK_POINT'||mode==='PAIR') {
    const weak = Object.entries(weakKeys).filter(([k,v]) => /^[a-z]$/i.test(k) && v > 0).sort((a,b) => b[1]-a[1]).slice(0,5);
    const score = (q: TypingQuestion) => { const text = keys(q); return weak.reduce((sum,[key,weight]) => sum + Math.min(20, weight) * [...text].filter(c=>c===key.toLowerCase()).length,0); };
    return shuffled.map(q=>({q,score:score(q)})).sort((a,b)=>b.score-a.score).map(x=>x.q);
  }
  return shuffled;
}
