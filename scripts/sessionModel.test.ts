import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserIdentity,deviceActivity,deviceTitle,openSessions} from '../src/features/sessionModel';

test('Los nombres distinguen el sistema y el navegador incluso con identificadores de compatibilidad',()=>{
  const fixtures=[
    ['Windows NT 10.0 Chrome/135 Safari/537','Google Chrome (Windows)'],
    ['Windows NT 10.0 Chrome/135 Safari/537 Edg/134','Microsoft Edge (Windows)'],
    ['Linux Android 14 Chrome/135 SamsungBrowser/14','Samsung Internet (Android)'],
    ['iPhone CriOS/88 Mobile Safari/537','Google Chrome (iOS)'],
    ['X11 Linux Firefox/143','Firefox (Linux)'],
    ['Macintosh Safari/537','Safari (macOS)'],
    ['Linux Android Chrome/88','Google Chrome (Android)'],
    ['','Navegador'],
  ];
  for(const [ua,expected] of fixtures)assert.equal(deviceTitle(browserIdentity(ua)),expected);
  assert.equal(browserIdentity('Macintosh Safari/17',5).platform,'iPadOS');
});
test('Dos sesiones del mismo navegador se distinguen por identidad, no por nombre',()=>{
  const device={browser:'Google Chrome',platform:'Windows',lastActive:60,id:'a'};
  const records=[device,{...device,id:'b',lastActive:120},{...device,id:'c',closed:true},{...device,id:'d',lastActive:10}];
  assert.deepEqual(openSessions(records,'d').map(d=>d.id),['d','b','a']);
});
test('La última actividad usa fechas locales incluso al cambiar de año',()=>{
  const today=new Date(2026,0,1,1).getTime();
  assert.match(deviceActivity(today,today),/hoy/);
  assert.match(deviceActivity(today-7200000,today),/ayer/);
  assert.match(deviceActivity(today-172800000,today),/2025/);
});
