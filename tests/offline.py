"""The website after its first visit: every file is stored, and the game opens with the server gone. Run: python tests/offline.py"""
import asyncio, functools, http.server, os, re, sys, threading
from playwright.async_api import async_playwright
from browser import GAME, Quiet


async def main():
    have = {os.path.relpath(os.path.join(d, f), GAME).replace(os.sep, '/') for d, _, fs in os.walk(GAME) for f in fs}
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=GAME)); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_address[1]}/?sw'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = await (await b.new_context(viewport=dict(width=800, height=360))).new_page(); g.set_default_timeout(240000)
        await g.goto(url); await g.wait_for_function('window.ready')
        count = "(async()=>{const n=(await caches.keys())[0];return n?(await (await caches.open(n)).keys()).length:0})()"
        for _ in range(90):
            if await g.evaluate(count) >= len(have) - 5: break
            await g.wait_for_timeout(1000)
        got = set(await g.evaluate("(async()=>(await (await caches.open((await caches.keys())[0])).keys()).map(r=>new URL(r.url).pathname.slice(1)))()"))
        left = {f for f in have - got if f not in ('index.html', 'sw.js', 'icon-180.png', 'icon-512.png', 'icon-full.png')}; print('not stored:', sorted(left) or 'nothing')
        srv.shutdown(); srv.server_close(); await g.reload(); await g.wait_for_function('window.ready')
        await g.evaluate("HIM.S().map='fuji';HIM.travel('fuji')"); await g.wait_for_function("HIM.G.mapId==='fuji'&&!HIM.G.busy"); print('opened with no server, and travelled to Fuji'); await b.close(); sys.exit(1 if left else 0)

asyncio.run(main())
