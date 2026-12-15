export const EXAM_SECONDS=60;
export const EXAM_LEVELS=[
{label:'10級',cpm:30,accuracy:75},{label:'9級',cpm:45,accuracy:78},{label:'8級',cpm:60,accuracy:82},{label:'7級',cpm:80,accuracy:85},{label:'6級',cpm:105,accuracy:88},{label:'5級',cpm:130,accuracy:90},{label:'4級',cpm:165,accuracy:92},{label:'3級',cpm:200,accuracy:93},{label:'2級',cpm:250,accuracy:95},{label:'1級',cpm:300,accuracy:96},{label:'初段',cpm:400,accuracy:97},{label:'二段',cpm:450,accuracy:97},{label:'三段',cpm:500,accuracy:98},{label:'四段',cpm:550,accuracy:98},{label:'五段',cpm:600,accuracy:98},{label:'達人',cpm:800,accuracy:99}
] as const;
export function examRank(cpm:number,accuracy:number):number {return EXAM_LEVELS.reduce((rank,l,i)=>cpm>=l.cpm&&accuracy>=l.accuracy?i+1:rank,0);}
export function examLabel(rank=0):string{return EXAM_LEVELS[rank-1]?.label??'未取得';}
export const CATEGORY_LABELS={BASIC:'基礎',RPG:'ファンタジー',SCHOOL:'学校',PROVERB:'ことわざ・四字熟語',SEASON:'季節',GEOGRAPHY:'世界・日本地理',FOOD:'食べ物',DAILY:'日常文章',SCIENCE:'理科',SOCIAL:'社会',ENGLISH:'英単語・英文',TECH:'プログラミング',KEYS:'数字・記号'} as const;
