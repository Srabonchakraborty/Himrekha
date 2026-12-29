"""Plays through the game the way a new player would. Run: python tests/smoke.py"""
import asyncio, sys
from browser import game


async def main():
    ok = True
    def check(what, good, seen=''):
        nonlocal ok; ok &= bool(good); print('ok  ' if good else 'FAIL', what, '' if good else seen)
    async with game(phone=True) as g:
        await g.click('#fn .btn.go'); check('a name is asked for', 'name' in await g.inner_text('#fne'))
        check('no picture is put in for the player', await g.evaluate("!HIM.S().prof.pic && !!document.querySelector('#me .pic.no')"))
        await g.fill('#fnm', 'Mira'); await g.click('#fn .btn.go')
        for m in ('everest', 'matterhorn', 'fuji', 'himrekha'):
            await g.evaluate(f"document.querySelector('#maps [data-m={m}]').click()")
            await g.wait_for_function(f"HIM.G.mapId==='{m}'&&!HIM.G.busy&&HIM.G.state==='lobby'&&document.querySelector('#load').classList.contains('off')"); check('map ' + m, True)
        for r in ('board', 'bike', 'sled', 'mobile', 'ski'):
            await g.evaluate(f"document.querySelector('#rides [data-r={r}]').click()"); check('ride ' + r, await g.evaluate('HIM.S().look.ride') == r)
        await g.evaluate("document.querySelector('#start').click()"); await g.wait_for_timeout(700); await g.evaluate("document.querySelector('#dlg button')?.click()")
        await g.wait_for_function("HIM.G.state==='race'"); await g.wait_for_function('HIM.G.me.s>0')
        s = await g.evaluate("[HIM.G.me.s, HIM.G.racers.length]"); check('the race runs', s[0] > 0 and s[1] == 6, s)
        # the rest of the race at speed, without drawing it
        t = await g.evaluate("""(()=>{const G=HIM.G,w=G.world,f=[G.post.render,w.update,w.reflect];G.post.render=w.update=w.reflect=()=>{};G.me.skill=.9;G.me.bias=0;const real=G.frame.bind(G);for(let i=0;i<60*200&&!G.racers.every(r=>r.done);i++){if(!G.me.done)G.me.brain(1/60,null);real(1/60)}[G.post.render,w.update,w.reflect]=f;return G.rank().map(r=>[r.name,r.done,r.tot])})()""")
        check('everyone finishes, first over the line is first', all(x[1] for x in t) and t == sorted(t, key=lambda x: x[2]), t)
        check('nothing failed or came from outside', not g.problems, g.problems)
    sys.exit(0 if ok else 1)

asyncio.run(main())
