import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visibleViewport,popupLimits,fitPopup} from '../src/features/viewportFit';

test('una ventana visible pequeña limita ambos ejes de un menú',()=>{
 const v=visibleViewport({offsetLeft:0,offsetTop:0,width:320,height:340},320,780);
 assert.deepEqual(popupLimits(v),{left:8,top:8,right:312,bottom:332,maxWidth:304,maxHeight:324});
 assert.deepEqual(fitPopup({x:295,y:290},{width:248,height:200},v),{x:64,y:132});
});
test('el desplazamiento de visualViewport conserva los márgenes al aparecer el teclado',()=>{
 const v=visibleViewport({offsetLeft:20,offsetTop:110,width:300,height:270},360,800);
 assert.deepEqual(fitPopup({x:2,y:750},{width:230,height:180},v),{x:28,y:192});
});
test('un menú mayor que la pantalla queda anclado al margen superior',()=>{
 const v=visibleViewport(undefined,320,240);
 assert.deepEqual(fitPopup({x:200,y:200},{width:400,height:430},v),{x:8,y:8});
});
