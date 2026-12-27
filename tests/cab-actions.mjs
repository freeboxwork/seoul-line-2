// Drive tests start with a fresh browser context. Dismiss the actual
// bulletin, leaving persistence and the first-drive guide independent.
import assert from 'node:assert/strict';

export async function closeUpdates(page){
 const dialog=page.locator('#updates');
 if(!await dialog.isVisible())return;
 await page.locator('#newsDone').click();
 await dialog.waitFor({state:'hidden'});
}

export async function leverPoint(page,n){
 assert.ok(Number.isInteger(n)&&n>=-7&&n<=4);
 const box=await page.locator('#leverRail').boundingBox();
 assert.ok(box&&box.width>0&&box.height>0,'Visible drive lever');
 return [box.x+box.width*(n+7.5)/12,box.y+box.height/2]
}
export async function selectNotch(page,n,touch=false){
 const [x,y]=await leverPoint(page,n);
 if(touch)await page.touchscreen.tap(x,y);
 else await page.mouse.click(x,y)
}
