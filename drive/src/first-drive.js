// A first-run coach on top of the normal simulation. No scripted inputs,
// extra train state or pauses. The driving controls remain usable throughout.
const memory='seoul-line2.first-drive.v1';
export function firstDrive(sim,opt){
 const byId=id=>document.getElementById(id);
 const panel=byId('firstDrive'),start=byId('lessonStart'),end=byId('endLesson');
 const reducedSpace=matchMedia('(pointer:coarse), (max-width:930px), (max-height:550px)');
 let active=true,requested=false,seconds=0,previousTime=0,previousMode=null,shown='';
 try{active=localStorage.getItem(memory)!=='done'}catch{}
 function hide(){
    panel.hidden=true;
    byId('hud').removeAttribute('data-coach');
    shown=''
 }
 function dismiss(){
    active=false;hide();
    try{localStorage.setItem(memory,'done')}catch{}
 }
 function replay(){
    active=requested=true;seconds=0;previousTime=sim.elapsed;previousMode=null;hide()
 }
 function show(step,focus,title,tip){
    const key=[step,focus,title,tip].join('/');
    if(key===shown)return;
    shown=key;
    panel.dataset.step=step;
    byId('hud').dataset.coach=focus;
    start.hidden=step!==1;
    end.firstElementChild.textContent=step===3?'완료':'건너뛰기';
    byId('lessonTitle').textContent=title;
    byId('lessonTip').textContent=tip;
    panel.hidden=false
 }
 function update(occupied){
    if(!active)return;
    const elapsed=Math.max(0,sim.elapsed-previousTime)/sim.rate;
    previousTime=sim.elapsed;
    if(sim.complete||(!requested&&sim.preview)||sim.waiting||sim.state==='missed'){
       if(previousMode!==null)dismiss();
       else if(!panel.hidden)hide();
       return
    }
    const ready=sim.state==='ready';
    if(ready){seconds=0;previousMode=null}
    if(occupied||opt.view===3||sim.paused){
       if(!panel.hidden)hide();
       return
    }
    if(ready){
       const destination=sim.target.name.length<=6?sim.target.name+'역':'다음 역';
       show(1,'start',destination+'으로 출발해 볼까요?',sim.assist?
          '직접 운전해도 역에 가까워지면 자동으로 감속해요.':'정차 보조가 꺼져 있어요. 제동으로 속도를 줄여 정차하세요.');
       return
    }
    // Count real driving time so fast-forward and the pause menu never
    // shorten the reading time. A change of driving mode changes the tips.
    if(previousMode!==sim.auto){previousMode=sim.auto;seconds=0}
    else seconds+=elapsed;
    if(seconds>=14){dismiss();return}
    const touch=reducedSpace.matches;
    if(sim.auto){
       if(seconds<7)show(2,'look','창밖을 둘러보세요',touch?
          '드래그하면 시선이 바뀌고, 객실 버튼을 누르면 실내가 보여요.':
          '드래그로 시선을 돌리고 Q로 객실을 볼 수 있어요.');
       else show(3,'manual','직접 운전으로 전환하려면',touch?
          '가속이나 제동을 누르면 직접 운전으로 바뀌어요.':
          'W로 가속하거나 S로 제동하면 직접 운전으로 바뀌어요.');
    }else if(seconds<7){
       if(sim.request>=3||sim.kph>35)show(2,'speed','제한 속도를 확인하세요',
          '왼쪽 속도계의 빨간 원 안에 제한 속도가 표시돼요.');
       else show(2,'power','가속을 길게 눌러 보세요',touch?
          '가속 버튼을 누르고 있으면 출력이 한 단계씩 올라가요.':
          'W나 가속 버튼을 누르고 있으면 출력이 올라가요.');
    }else show(3,'slow','속도를 조절해 보세요',touch?
       '중립을 누르면 가속이 멈춰요. 속도를 줄이려면 제동을 누르세요.':
       'Space로 중립에 놓고 S로 제동을 걸어요.');
 }
 return {update,dismiss,replay}
}
