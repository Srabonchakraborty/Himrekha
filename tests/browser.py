"""Serves ../game and opens it in Chromium. Every address outside the game is refused, which proves nothing is loaded from the web."""
import contextlib, functools, http.server, json, os, threading
from playwright.async_api import async_playwright

GAME = os.environ.get('GAME') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game')


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.woff2': 'font/woff2'}
    def log_message(self, *a): pass


@contextlib.asynccontextmanager
async def game(w=800, h=360, save=None, still=False, phone=False):
    """still=True stops the draw loop, so slow software rendering only draws the frames a script asks for."""
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=GAME))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    home = f'http://127.0.0.1:{srv.server_address[1]}/'
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        c = await b.new_context(viewport=dict(width=w, height=h), has_touch=phone, is_mobile=phone)
        g = await c.new_page(); g.set_default_timeout(240000); g.problems = []
        g.on('pageerror', lambda e: g.problems.append(str(e)[:400]))
        g.on('response', lambda r: r.status >= 400 and g.problems.append(f'{r.status} {r.url}'))
        async def route(r):
            if r.request.url.startswith(home): return await r.continue_()
            g.problems.append('outside address: ' + r.request.url[:120]); await r.abort()
        await c.route('**/*', route)
        js = 'window.__shot=1;' if still else ''
        if save: js += f"if(!localStorage.getItem('himrekha'))localStorage.setItem('himrekha',{json.dumps(json.dumps(save))});"
        if js: await g.add_init_script(js)
        await g.goto(home + 'index.html'); await g.wait_for_function('window.ready')
        try: yield g
        finally: await b.close(); srv.shutdown()
