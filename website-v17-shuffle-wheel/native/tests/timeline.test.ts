import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frameAt} from '../src/video/timeline.ts';
import type {PostDraft} from '../src/models.ts';
test('multi-photo export and preview choose the same frame, including loop boundaries',()=>{
 const draft={moment:{id:'a'},moments:[{id:'a'},{id:'b'},{id:'c'}],duration:9} as PostDraft;
 assert.equal(frameAt(draft,0).index,0);assert.equal(frameAt(draft,3).index,1);assert.equal(frameAt(draft,6).index,2);assert.equal(frameAt(draft,9).index,0);assert.equal(frameAt(draft,-.1).index,2);
});
