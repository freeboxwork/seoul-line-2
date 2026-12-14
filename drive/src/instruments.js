// The scale is a 240° sweep. Keep its divisions and labels static during the run.
export function speedDial(){
 const point=(value,r)=>{
   const a=(150+value*2.4)*Math.PI/180;
   return [90+Math.cos(a)*r,90+Math.sin(a)*r].map(x=>x.toFixed(2))
 };
 const arc=(r)=>'M'+point(0,r)+'A'+r+' '+r+' 0 1 1 '+point(100,r);
 let ticks='',numbers='';
 for(let k=0;k<=100;k+=2){
   const long=k%10===0;
   ticks+='<path class="'+(long?'major':'minor-tick')+'" d="M'+point(k,74)+'L'+point(k,long?65:70)+'"/>';
   if(k%20===0){
     const [x,y]=point(k,55);
     numbers+='<text x="'+x+'" y="'+y+'">'+k+'</text>';
   }
 }
 return '<path class="rim" d="'+arc(87)+'"/><path class="scale" d="'+arc(81)+'"/>'+
   '<path id="speedArc" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" d="'+arc(81)+'"/>'+
   ticks+numbers+'<path id="limitPointer" d="M87 2h6l-3 11Z"/><path id="dialPin" d="M88 4h4v15l-2 6-2-6Z"/>'
}

// Letter ranks are presentation only. Base them on the rounded mean before
// adding chain bonuses so full and partial routes use the same scale.
const ranks=[['S',95],['A',85],['B',70],['C',55],['D',0]];
export const rankFor=mean=>ranks.find(([,floor])=>mean>=floor)[0];
export const gradeGuide='등급은 연속 보너스를 제외한 역당 평균으로 정합니다. '+
 ranks.slice(0,-1).map(([rank,floor])=>rank+' '+floor+'점 이상').join(' · ')+' · D '+ranks.at(-2)[1]+'점 미만';

const letters={
 S:'M74 48q0-15 14-15h19q12 0 12 12v5h-14v-3q0-3-4-3h-9q-4 0-4 5v2q0 3 4 4l15 3q11 2 11 13v5q0 15-14 15H84q-12 0-12-12v-6h14v3q0 4 4 4h10q4 0 4-5v-2q0-4-5-5l-14-3q-11-2-11-12Z',
 A:'M82 34h26l12 56h-15l-2-11H86l-3 11H68Zm6 34h13l-5-23h-2Z',
 B:'M74 34h31q13 0 13 13v3q0 8-8 11 9 2 9 11v5q0 13-14 13H74Zm14 11v11h12q4 0 4-5v-2q0-4-4-4Zm0 22v12h12q5 0 5-4v-4q0-4-5-4Z',
 C:'M116 54h-14v-4q0-5-5-5h-6q-5 0-5 6v22q0 6 5 6h6q5 0 5-5v-4h14v6q0 15-14 15H86q-14 0-14-15V48q0-15 14-15h16q14 0 14 15Z',
 D:'M73 34h26q18 0 18 19v18q0 19-18 19H73Zm14 12v32h10q6 0 6-8V54q0-8-6-8Z'
};
// Echo the cab speedometer. The illuminated arc is the scored average.
export function medal(rank,score){
 const points=Math.max(0,Math.min(100,score));
 return `<svg class="medal" viewBox="0 0 144 144" role="img" aria-label="${rank} 등급">
   <defs>
     <linearGradient id="alloy" x2=".24" y2="1">
       <stop stop-color="var(--light)"/><stop offset=".44" stop-color="var(--metal)"/>
       <stop offset="1" stop-color="var(--edge)"/>
     </linearGradient>
     <radialGradient id="dialFace" cx=".34" cy=".1" r=".94">
       <stop stop-color="var(--edge)" stop-opacity=".56"/><stop offset="1" stop-color="#0a141f"/>
     </radialGradient>
     <linearGradient id="letter" x2="0" y2="1">
       <stop stop-color="white"/><stop offset=".46" stop-color="var(--light)"/><stop offset="1" stop-color="var(--metal)"/>
     </linearGradient>
   </defs>
   <g transform="translate(72 72)" fill="none">
     <circle r="70" stroke="var(--metal)" stroke-opacity=".24" fill="#07131eee"/>
     <circle r="65" stroke="#304654" stroke-width="3"/>
     <circle r="65" stroke="url(#alloy)" stroke-width="3.4" pathLength="100" stroke-dasharray="${points} 100" transform="rotate(-90)" stroke-linecap="round"/>
     <circle r="58" stroke="var(--light)" opacity=".7" stroke-width="4" stroke-dasharray=".48 3.52" pathLength="240"/>
     <circle r="51" fill="url(#dialFace)" stroke="var(--metal)" stroke-opacity=".33"/>
     <path d="m0-69 5 6-5 5-5-5z" fill="var(--light)"/>
   </g>
   <path fill="url(#letter)" fill-rule="evenodd" transform="translate(-16 4) scale(.93)" d="${letters[rank]}"/>
   <text x="73" y="105" text-anchor="middle" fill="var(--light)" font-size="9.4" font-family="Arial" font-weight="bold" letter-spacing="2.4">GRADE</text>
 </svg>`
}
