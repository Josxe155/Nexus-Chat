import {test} from 'node:test';import assert from 'node:assert/strict';import {tabletLayout} from '../src/features/tabletLayout';
test('only eligible touch landscape tablets default to split view',()=>{assert.deepEqual(tabletLayout(true,null),{eligible:true,split:true});assert.deepEqual(tabletLayout(false,'on'),{eligible:false,split:false});});
test('explicit local single pane preference remains respected',()=>{assert.deepEqual(tabletLayout(true,'off'),{eligible:true,split:false});assert.deepEqual(tabletLayout(true,'on'),{eligible:true,split:true});});
