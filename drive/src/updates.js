import {$,onDismiss} from './ui.js';

// Dismissal belongs to this issue of the bulletin, separately from the tutorial.
const issue='seoul-line-2.updates';
const version='ios-loading-2026-12-28';

export function updateNotice(sim,refresh){
  const dialog=$('updates'),skip=$('skipUpdates'),warning=$('newsStorage');
  let pausedHere=false;
  try{skip.checked=localStorage.getItem(issue)===version}catch{}
  function show(){
    if(dialog.open)return;
    pausedHere=!sim.paused;
    if(pausedHere)sim.paused=true;
    dialog.showModal();
    dialog.querySelector('.newsBody').scrollTop=0;
    $('newsDone').focus({preventScroll:true});
  }
  skip.addEventListener('change',()=>{
    try{
      if(skip.checked)localStorage.setItem(issue,version);
      else localStorage.removeItem(issue);
      warning.hidden=true;
    }catch{
      skip.checked=!skip.checked;
      warning.hidden=false;
    }
  });
  $('newsClose').onclick=$('newsDone').onclick=()=>dialog.close();
  $('newsAgain').onclick=show;
  onDismiss(dialog,()=>{
    if(pausedHere){sim.paused=false;refresh()}
    pausedHere=false;
  });
  if(!skip.checked)show();
}
