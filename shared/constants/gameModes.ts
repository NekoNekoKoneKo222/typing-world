import { LEARNING_QUESTIONS } from './learningQuestions.js';
import type {
  AnnouncementItem,
  EventBannerInfo,
  GameModeMeta,
  TypingQuestion,
} from '../types/index.js';

export const GAME_MODES: GameModeMeta[] = [
  {
    id: 'TRAINING',
    labelEn: 'TRAINING',
    labelJa: 'タイピング道場',
    shortDesc: 'ローマ字入力・苦手キー克服・デイリーテスト',
    phase: 1,
    playable: true,
    accentColor: '#38bdf8',
    iconGlyph: '⚔',
    buildingPos: { rx: 0.22, ry: 0.56 },
  },
  {
    id: 'BATTLE',
    labelEn: 'BATTLE',
    labelJa: 'タイピングバトル',
    shortDesc: '通常/強攻撃・防御入力・コンボでモンスター討伐！',
    phase: 2,
    playable: true,
    accentColor: '#f43f5e',
    iconGlyph: '🔥',
    buildingPos: { rx: 0.78, ry: 0.54 },
  },
  {
    id: 'PARTY',
    labelEn: 'GAME CENTER',
    labelJa: 'ゲームセンター',
    shortDesc: 'レース・バトル・サバイバル・クイズの4種目！',
    phase: 2,
    playable: true,
    accentColor: '#f59e0b',
    iconGlyph: '🎮',
    buildingPos: { rx: 0.50, ry: 0.48 },
  },
  {
    id: 'ADVENTURE',
    labelEn: 'ADVENTURE',
    labelJa: '冒険ギルド',
    shortDesc: '8つの世界を巡る探索RPG・モンスター討伐＆ボス戦！',
    phase: 4,
    playable: true,
    accentColor: '#22c55e',
    iconGlyph: '🗺',
    buildingPos: { rx: 0.14, ry: 0.42 },
  },
  {
    id: 'LIFE',
    labelEn: 'LIFE',
    labelJa: '生活・農園',
    shortDesc: '農業・採掘・釣り・料理・街づくりをタイピングで体験！',
    phase: 4,
    playable: true,
    accentColor: '#84cc16',
    iconGlyph: '🌾',
    buildingPos: { rx: 0.86, ry: 0.42 },
  },
  {
    id: 'RANKING',
    labelEn: 'RANKING',
    labelJa: 'ランキング',
    shortDesc: '全国・クラス別スピード／正確率／スコアランキング',
    phase: 3,
    playable: true,
    accentColor: '#eab308',
    iconGlyph: '🏆',
    buildingPos: { rx: 0.36, ry: 0.43 },
  },
  {
    id: 'COLLECTION',
    labelEn: 'COLLECTION',
    labelJa: 'コレクション',
    shortDesc: 'スキン・ペット・称号・装飾のショップ＆着せ替え',
    phase: 4,
    playable: true,
    accentColor: '#a855f7',
    iconGlyph: '✨',
    buildingPos: { rx: 0.64, ry: 0.43 },
  },
  {
    id: 'QUESTS',
    labelEn: 'QUESTS',
    labelJa: 'クエスト掲示板',
    shortDesc: 'デイリー・週間・ストーリー依頼を達成して報酬ゲット！',
    phase: 4,
    playable: true,
    accentColor: '#fb923c',
    iconGlyph: '📜',
    buildingPos: { rx: 0.31, ry: 0.65 },
  },
  {
    id: 'FRIENDS',
    labelEn: 'ONLINE & FRIENDS',
    labelJa: 'オンライン＆フレンド',
    shortDesc: '最大8人ルーム対戦・協力プレイ＆フレンド招待！',
    phase: 3,
    playable: true,
    accentColor: '#ec4899',
    iconGlyph: '🤝',
    buildingPos: { rx: 0.69, ry: 0.65 },
  },
  {
    id: 'WORLD',
    labelEn: 'EVENTS & WORLD',
    labelJa: 'イベント＆大会',
    shortDesc: '季節イベントボス・クラス対抗トーナメント開催中！',
    phase: 6,
    playable: true,
    accentColor: '#06b6d4',
    iconGlyph: '🎪',
    buildingPos: { rx: 0.50, ry: 0.32 },
  },
];

export const DEFAULT_EVENT_BANNER: EventBannerInfo = {
  id: 'evt-world-opening',
  code: 'WORLD_OPENING',
  title: 'WORLD OPENING 記念フェスティバル開催中！',
  subtitle: '全モード開放！オンラインルーム・8つの冒険世界・生活農園・季節イベントを楽しもう！',
  periodLabel: 'グランドオープン記念',
  badge: 'LIVE EVENT',
};

export const INITIAL_ANNOUNCEMENTS: AnnouncementItem[] = [];

export const INITIAL_TYPING_QUESTIONS: TypingQuestion[] = [
  ...LEARNING_QUESTIONS,
  { id: 'q-01', display: 'はじまりの街', reading: 'はじまりのまち', category: 'RPG', difficulty: 1 },
  { id: 'q-02', display: 'ぼうけんのたび', reading: 'ぼうけんのたび', category: 'RPG', difficulty: 1 },
  { id: 'q-03', display: 'しずかなもり', reading: 'しずかなもり', category: 'RPG', difficulty: 1 },
  { id: 'q-04', display: 'ちいさなゆうしゃ', reading: 'ちいさなゆうしゃ', category: 'RPG', difficulty: 1 },
  { id: 'q-05', display: 'つよいまほう', reading: 'つよいまほう', category: 'RPG', difficulty: 1 },
  { id: 'q-06', display: 'ふしぎなたからばこ', reading: 'ふしぎなたからばこ', category: 'RPG', difficulty: 1 },
  { id: 'q-07', display: 'じぶんのペースでいこう', reading: 'じぶんのぺーすでいこう', category: 'SCHOOL', difficulty: 2 },
  { id: 'q-08', display: 'みんなで協力してクリアしよう', reading: 'みんなできょうりょくしてくりあしよう', category: 'SCHOOL', difficulty: 2 },
  { id: 'q-09', display: 'せいかくにうってコンボをつなぐ', reading: 'せいかくにうってこんぼをつなぐ', category: 'BASIC', difficulty: 2 },
  { id: 'q-10', display: 'きょうのれんしゅうが未来をつくる', reading: 'きょうのれんしゅうがみらいをつくる', category: 'SCHOOL', difficulty: 2 },
  { id: 'q-11', display: 'しゃきっとせすじをのばそう', reading: 'しゃきっとせすじをのばそう', category: 'BASIC', difficulty: 2 },
  { id: 'q-12', display: 'ちょこっとずつスピードアップ', reading: 'ちょこっとずつすぴーどあっぷ', category: 'BASIC', difficulty: 2 },
  { id: 'q-13', display: 'てんくうのしまをめざしてとぶ', reading: 'てんくうのしまをめざしてとぶ', category: 'RPG', difficulty: 2 },
  { id: 'q-14', display: 'こおりのだいちで星をみあげる', reading: 'こおりのだいちでほしをみあげる', category: 'RPG', difficulty: 2 },
  { id: 'q-15', display: 'しんじつのかぎはちかくにある', reading: 'しんじつのかぎはちかくにある', category: 'RPG', difficulty: 2 },
  { id: 'q-16', display: 'ちりもつもればやまとなる', reading: 'ちりもつもればやまとなる', category: 'PROVERB', difficulty: 2 },
  { id: 'q-17', display: 'しっぱいはせいこうのもと', reading: 'しっぱいはせいこうのもと', category: 'PROVERB', difficulty: 2 },
  { id: 'q-18', display: '継続は力なり、毎日コツコツ練習しよう', reading: 'けいぞくはちからなりまいにちこつこつれんしゅうしよう', category: 'PROVERB', difficulty: 3 },
  { id: 'q-19', display: 'タイピングワールドで世界中の仲間と競おう', reading: 'たいぴんぐわーるどでせかいじゅうのなかまときそおう', category: 'RPG', difficulty: 3 },
  { id: 'q-20', display: 'すばやく正確に入力して伝説の称号を手に入れよう', reading: 'すばやくせいかくににゅうりょくしてでんせつのしょうごうをてにいれよう', category: 'RPG', difficulty: 3 },
];

export const PASSWORD_LENGTH = 18;
export const DISPLAY_NAME_MIN_LEN = 2;
export const DISPLAY_NAME_MAX_LEN = 16;

export function expRequiredForLevel(level: number): number {
  return Math.floor(100 * Math.pow(level, 1.35));
}
