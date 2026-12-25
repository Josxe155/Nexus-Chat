export type VisibleViewport={left:number;top:number;width:number;height:number};
export type ViewportSource={offsetLeft:number;offsetTop:number;width:number;height:number};
export function visibleViewport(viewport:ViewportSource|null|undefined,layoutWidth:number,layoutHeight:number):VisibleViewport{
 const finite=(value:number|undefined,fallback:number)=>Number.isFinite(value)?Number(value):fallback;
 return {left:Math.max(0,finite(viewport?.offsetLeft,0)),top:Math.max(0,finite(viewport?.offsetTop,0)),width:Math.max(1,Math.min(layoutWidth,finite(viewport?.width,layoutWidth))),height:Math.max(1,Math.min(layoutHeight,finite(viewport?.height,layoutHeight)))};
}
export function popupLimits(v:VisibleViewport,margin=8){
 const mx=Math.min(margin,v.width/4),my=Math.min(margin,v.height/4);
 return {left:v.left+mx,top:v.top+my,right:v.left+v.width-mx,bottom:v.top+v.height-my,maxWidth:Math.max(1,v.width-2*mx),maxHeight:Math.max(1,v.height-2*my)};
}
export function fitPopup(anchor:{x:number;y:number},size:{width:number;height:number},v:VisibleViewport,margin=8){
 const limits=popupLimits(v,margin);
 return {x:Math.max(limits.left,Math.min(anchor.x,limits.right-size.width)),y:Math.max(limits.top,Math.min(anchor.y,limits.bottom-size.height))};
}
