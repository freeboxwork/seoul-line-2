import {carCount} from './services.js';

// Additional context is only constructed at street zoom in the full map.
// Outlines are already in the north-up frame used by line-map.js. Decode
// into a canvas path per visible tile, never per building or driving frame.
export function traceBlocks(path,[ox,oy,points]){
 let count=0;
 for(let i=0;i<points.length;){
    const n=points[i++];
    let x=ox+points[i++],y=oy+points[i++];
    path.moveTo(x,y);
    for(let j=1;j<n;j++){
       x+=points[i++];y+=points[i++];
       path.lineTo(x,y)
    }
    path.closePath();count++
 }
 return count
}

export function outlineLayer(detail){
 const cache=new Map();
 return (c,[x,y],z,w,h)=>{
    if(z<.128)return;
    const dx=w*.5/z+372,dy=h*.5/z+372;
    c.save();
    c.fillStyle='#27414e';c.strokeStyle='#355361';c.lineWidth=.7/z;
    c.globalAlpha=Math.min(1,(z-.128)*5.2);
    for(const tile of detail.tiles){
       const [u,v]=tile;
       if(u>x+dx||v>y+dy||u+detail.size<x-dx||v+detail.size<y-dy)continue;
       let path=cache.get(tile);
       if(!path){
          path=new Path2D();
          traceBlocks(path,tile);
          cache.set(tile,path)
       }
       c.fill(path);
       if(z>.44)c.stroke(path)
    }
    c.restore()
 }
}

// Locate each car along the same curve as the simulation. The yellow arrow
// always marks the train centre, including where a loop wraps at Seongsu.
export function consistSegments(model,cars,s){
 const list=[];
 for(let j=0;j<cars;j++){
    const t=s+((cars-1)/2-j)*20;
    list.push([model.locate(t+9.73),model.locate(t-9.73)])
 }
 return list
}
export function drawConsist(c,model,sim,screen,z,blocked){
 const cars=carCount(sim.route);
 if(z*cars*20<31||z<.146)return;
 const slices=consistSegments(model,cars,sim.s);
 c.save();
 const r=Math.min(6,2.42+z*1.98),gap=Math.min(1.3,.5+z*.69);
 for(const [a,b] of slices){
    const [u,v]=screen(a),[x,y]=screen(b);
    const half=Math.hypot(x-u,y-v)*.5;
    if(half<.5)continue;
    c.save();
    c.translate((u+x)*.5,(v+y)*.5);
    c.rotate(Math.atan2(v-y,u-x));
    c.fillStyle='#132530';
    c.fillRect(-half-.11,-r-1,2*half+.22,2*r+2);
    c.fillStyle='#ffce69';
    if(half>gap)c.fillRect(-half+gap,-r,2*(half-gap),2*r);
    c.restore();
    blocked.push([Math.min(u,x)-r,Math.min(y,v)-r,Math.abs(x-u)+2*r,Math.abs(y-v)+2*r])
 }
 c.restore()
}

export function exitSigns(c,gates,screen,z,blocked,overlaps){
 let n=0;
 if(z<.409)return n;
 c.save();
 c.font='bold 11px Arial, sans-serif';c.lineWidth=1.2;c.textAlign='center';c.textBaseline='middle';
 const h=16;
 for(const [,u,v,ref] of gates){
    const [x,y]=screen([u,v]);
    if(x<0||x>c.canvas.width||y<0||y>c.canvas.height)continue;
    const w=Math.max(h,Math.ceil(c.measureText(ref).width)+6);
    const fit=(dx,dy)=>!overlaps(x+dx-w/2-1,y+dy-h/2-1,w+2,h+2);
    let ox=0,oy=0;
    if(!fit(0,0)){
       // An exit at the platform centre can hide behind the name or train.
       // Keep a fine leader to the true position, never offset the entrance.
       if(blocked.some(([a,b,W,H])=>W>=90&&H>38&&x>a&&x<a+W&&y>b&&y<b+H))continue;
       let found=false;
       for(let j=0;j<16;j++){
          const angle=j*Math.PI/4,length=j>7?33:21;
          ox=Math.sin(angle)*length;oy=-Math.cos(angle)*length;
          if(fit(ox,oy)){found=true;break}
       }
       if(!found)continue;
       c.beginPath();c.moveTo(x,y);c.lineTo(x+ox,y+oy);
       c.strokeStyle='#dbbc73bf';c.stroke();
       c.fillStyle='#f4ce8a';c.beginPath();c.arc(x,y,1.85,0,Math.PI*2);c.fill()
    }
    const l=x+ox-w/2,t=y+oy-h/2;
    c.beginPath();c.roundRect(l,t,w,h,3);
    c.fillStyle='#182f37';c.fill();
    c.strokeStyle='#deba69';c.stroke();
    c.fillStyle='#ffe39a';c.fillText(ref,x+ox,y+oy+.7);
    blocked.push([l-2,t-2,w+4,h+4]);n++
 }
 c.restore();
 return n
}
