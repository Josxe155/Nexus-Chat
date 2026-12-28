export function photoEditorGeometry(width:number,height:number,rotation:number,ratio:string){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('La foto no tiene dimensiones válidas.');
 const rotated=Math.abs(rotation%180)===90,sourceWidth=rotated?height:width,sourceHeight=rotated?width:height;
 const requested=ratio==='original'?sourceWidth/sourceHeight:Number(ratio);
 const desired=Number.isFinite(requested)&&requested>0?requested:sourceWidth/sourceHeight;
 const cropWidth=Math.min(sourceWidth,sourceHeight*desired),cropHeight=cropWidth/desired;
 const scale=Math.min(1,2048/Math.max(cropWidth,cropHeight));
 return {width:Math.max(1,Math.round(cropWidth*scale)),height:Math.max(1,Math.round(cropHeight*scale)),scale};
}
export function fitPhotoPreview(width:number,height:number,availableWidth:number,availableHeight:number){
 if(width<=0||height<=0||availableWidth<=0||availableHeight<=0)return {width:0,height:0};
 const scale=Math.min(availableWidth/width,availableHeight/height);
 return {width:Math.floor(width*scale),height:Math.floor(height*scale)};
}
