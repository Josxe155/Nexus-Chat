// Structural regression checks on real production CSS, no network or account access.
import {readFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import postcss from 'postcss';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const html=readFileSync(join(root,'dist/index.html'),'utf8');
assert.match(html,/data-nexus-windows[^>]*data-nexus-web="desktop"/);
assert.match(html,/<title>Nexus Chat<\/title>/);
const sheets=[...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map(([,href])=>join(root,'dist',href.replace(/^\//,'')));
assert.ok(sheets.length,'No built CSS found');
const css=sheets.map(path=>readFileSync(path,'utf8')).join('\n');
assert.doesNotMatch(css,/@media\s*[^{}]*(?:max-width\s*:\s*1023px|hover\s*:\s*none|pointer\s*:\s*coarse)/i);
const hook=readFileSync(join(root,'src/features/useDesktopWeb.ts'),'utf8');
assert.match(hook,/return true/);
assert.doesNotMatch(hook,/matchMedia|innerWidth/);
const appearance=readFileSync(join(root,'src/features/Appearance.tsx'),'utf8');
assert.doesNotMatch(appearance, /matchMedia\('\(min-width:1024px\) and \(hover:hover\)'\)/, 'Windows appearance selection must not change mode with viewport width/hover');
assert.equal((appearance.match(/if\(chatId\)setView\('preview'\);/g) || []).length, 2, 'Both style restore and selection preserve the explicit per-chat preview');
const parsed=postcss.parse(css);
function matchesMedia(query,width){
 if(query.trim()==='not all')return false;
 if(/prefers-|height|hover|pointer/.test(query))return false;
 return [...query.matchAll(/(min|max)-width\s*:\s*(\d+)px/g)].every(([,which,n])=>which==='min'?width>=Number(n):width<=Number(n));
}
function matchesAt(rule,width){
 let current=rule.parent;
 while(current){if(current.type==='atrule'&&current.name==='media'&&!matchesMedia(current.params,width))return false;current=current.parent;}
 return true;
}
function ruleHas(selector,prop,value,width){
 let found=false;
 parsed.walkRules(rule=>{
  if(!selector.test(rule.selector)||!matchesAt(rule,width))return;
  if(rule.nodes.some(node=>node.type==='decl'&&node.prop===prop&&value.test(node.value)))found=true;
 });
 return found;
}
for(const width of [680,720,900,1366]){
 assert.equal(ruleHas(/^\.workspace-frame>\.mobile-hidden$/,'display',/^none$/,width),false,'Mobile-only hidden panes enabled at '+width);
 assert.equal(ruleHas(/^\.desktop-rail,\.desktop-welcome-actions(?:,.*)?$/,'display',/^none$/,width),false,'Desktop rail hidden at '+width);
 assert.ok(ruleHas(/^\.desktop-rail$/,'display',/^flex$/,width));
 assert.ok(ruleHas(/^\.has-desktop-panel #workspace-detail-host$/,'display',/^block$/,width));
 assert.ok(ruleHas(/^html\[data-nexus-windows\] \.workspace-frame>\.mobile-hidden$/,'display',/^flex$/,width));
 assert.ok(ruleHas(/^html\[data-nexus-windows\] \.mobile-bottom-nav$/,'display',/^none$/,width));
 if(width<1200)assert.ok(ruleHas(/nexus-workspace:not\(\.has-desktop-panel\) \.workspace-sidebar$/,'width',/^clamp\(270px,38vw,390px\)$/,width));
 console.log('Windows desktop CSS structural checks passed at '+width+'px.');
}
