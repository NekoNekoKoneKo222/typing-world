import {test} from 'node:test';
import assert from 'node:assert/strict';
import { LEARNING_QUESTIONS, selectLearningQuestions } from '../server-build/shared/constants/learningQuestions.js';
import { RomajiTypingFSM, tokenizeReading } from '../server-build/shared/typing/romajiEngine.js';
test('learning bank has unique ids and every reading is fully typeable',()=>{assert.ok(LEARNING_QUESTIONS.length>=140);assert.equal(new Set(LEARNING_QUESTIONS.map(q=>q.id)).size,LEARNING_QUESTIONS.length);for(const q of LEARNING_QUESTIONS){const tokens=tokenizeReading(q.reading);assert.equal(tokens.map(t=>t.kana).join(''),q.reading,q.display);const fsm=new RomajiTypingFSM(q.reading);for(const key of tokens.map(t=>t.options[0]).join(''))assert.ok(fsm.handleKey(key).hit,q.display+' '+key);assert.ok(fsm.isComplete(),q.display);}});
test('training pools separate words and sentences and prioritize weak keys',()=>{assert.ok(selectLearningQuestions(LEARNING_QUESTIONS,'WORD',{}).every(q=>q.difficulty===1));assert.ok(selectLearningQuestions(LEARNING_QUESTIONS,'SENTENCE',{}).every(q=>q.difficulty>=2));const w=selectLearningQuestions(LEARNING_QUESTIONS,'WEAK_POINT',{z:10});assert.ok(tokenizeReading(w[0].reading).map(t=>t.options[0]).join('').includes('z'));});

import { examRank, examLabel } from '../server-build/shared/constants/academy.js';
test('exam requires both speed and accuracy',()=>{assert.equal(examLabel(examRank(300,96)),'1級');assert.notEqual(examLabel(examRank(300,80)),'1級');assert.equal(examRank(0,100),0);});

import {petLevel,petAffinity,lessonQuestions} from '../server-build/shared/constants/evolution.js';
test('pet progression is bounded and home lessons available',()=>{assert.equal(petLevel(0),1);assert.equal(petLevel(1e9),100);assert.equal(petAffinity(10000),100);assert.ok(lessonQuestions('HOME').length>5);});

import {isJapaneseQuestion} from '../server-build/shared/constants/learningQuestions.js';
test('English prompts never enter learning pools, including fallback and old saved questions',()=>{const english={id:'old-english',display:'hello world',reading:'hello world',category:'ENGLISH',difficulty:2};const tech={id:'old-tech',display:'HTML',reading:'html',category:'TECH',difficulty:1};const jp={id:'jp',display:'猫',reading:'ねこ',category:'DAILY',difficulty:1};assert.equal(isJapaneseQuestion(english),false);assert.equal(isJapaneseQuestion(tech),false);for(const mode of ['WORD','SENTENCE','FOCUS','EXAM','WEAK_POINT','GHOST','ENDLESS'])assert.ok(selectLearningQuestions([english,tech,jp],mode,{}).every(isJapaneseQuestion));assert.ok(LEARNING_QUESTIONS.every(isJapaneseQuestion));assert.ok(lessonQuestions('PRACTICAL').every(isJapaneseQuestion));assert.ok(!lessonQuestions('HOME').some(q=>q.display.includes('quick brown fox')));});
