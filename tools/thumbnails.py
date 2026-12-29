"""The small pictures on the map buttons, photographed inside the game. Needs: pip install playwright && playwright install chromium"""
import os; os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get('OUT', '../game')  # set OUT to write somewhere else and leave the game alone
import sys, asyncio, cv2; sys.path.insert(0, '../tests'); from browser import game
S={'himrekha':(700,8,14),'everest':(300,6,17),'matterhorn':(60,8,15),'fuji':(960,7,14)}
async def main():
    for mp in sys.argv[1:] or S:
        s, h, _ = S[mp]; save = dict(name='Mira', seen=1, map=mp, mode='day', pet='none', set=dict(q='medium', v=2, mb='off', res='auto', bots=0))
        js = f"""(async()=>{{await HIM.start('day');const G=HIM.G,T=await import('./js/terrain.js');G.level(0);G.me.sk.root.visible=false;G.me.blob.visible=false;G.me.trail.m.visible=false;document.querySelector('#hud').style.display='none';const c=G.cam,s={s},x=T.centre(s),y=T.ground(x,-s),pk=T.T.site?.peak;let ax,az;if(pk){{ax=pk[0];az=pk[1]}}else{{ax=T.centre(s+400);az=-s-400}};const L=Math.hypot(ax-x,az+s);c.clearViewOffset();c.position.set(x,y+{h},-s);c.up.set(0,1,0);c.fov=pk?40:46;const ty=pk?y+(pk[2]-y)*.45:T.ground(ax,az)+120;c.lookAt(ax,ty,az);c.updateProjectionMatrix();c.updateMatrixWorld();G.focus=c.position.clone();G.fade=0;G.post.g.uniforms.uFade.value=0;for(let i=0;i<3;i++){{G.post.lt=-99;G.r.info.reset();G.r.shadowMap.needsUpdate=true;G.world.update(3,c,G.focus);G.post.track(null,c,.016);G.post.render(c,G.world.light.position.clone().sub(G.world.light.target.position).normalize(),0,3)}}return 1}})()"""
        async with game(640, 400, save, still=True) as g:
            await g.evaluate(js); await g.screenshot(path='shot.png')
        d = '' if mp == 'himrekha' else mp + '/'; cv2.imwrite(f'{OUT}/data/{d}thumb.jpg', cv2.resize(cv2.imread('shot.png'), (256, 160), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 82]); os.remove('shot.png'); print(mp)
asyncio.run(main())
