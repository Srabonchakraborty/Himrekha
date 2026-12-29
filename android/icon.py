"""The app icon: a peak at dawn with one red run down it. Drawn here in code. Needs: pip install cairocffi"""
import cairocffi as C, os; os.chdir(os.path.dirname(os.path.abspath(__file__)))
def bg(c,S):
    g=C.LinearGradient(0,0,0,S)
    for o,h in((0,(.075,.16,.29)),(.45,(.33,.36,.52)),(.72,(.93,.60,.42)),(1,(.98,.78,.56))): g.add_color_stop_rgb(o,*h)
    c.set_source(g);c.paint()
def poly(c,P,col):
    c.move_to(*P[0]);[c.line_to(*p) for p in P[1:]];c.close_path();c.set_source_rgb(*col);c.fill()
def fg(c,S):
    u=S/108;c.save();c.scale(u,u)
    poly(c,[(-4,86),(16,66),(26,74),(36,62),(46,80),(60,110),(-4,110)],(.43,.45,.60));poly(c,[(60,82),(74,64),(84,73),(94,60),(112,84),(112,110),(60,110)],(.47,.47,.60))
    top=(55,25);poly(c,[top,(47,40),(42,47),(30,69),(12,96),(4,112),(104,112),(98,96),(82,71),(72,53),(66,46),(61,33)],(.97,.98,1))
    poly(c,[top,(61,33),(66,46),(72,53),(82,71),(98,96),(104,112),(66,112),(72,94),(62,78),(66,64),(57,52),(59,40)],(.60,.67,.81))
    poly(c,[(47,40),(42,47),(36,58),(43,53),(45,60),(50,50)],(.80,.86,.94))
    def run(o):
        pts=[(55.5,45),(45,54),(47,63),(60,70),(66,79),(52,86),(38,95),(42,112)];c.move_to(*pts[0]);c.curve_to(50,49,43,52,44.5,58);c.curve_to(46,65,63,66,63.5,75);c.curve_to(64,84,40,82,37,95);c.curve_to(36,102,38,108,40,114)
    c.set_line_cap(C.LINE_CAP_ROUND);run(0);c.set_source_rgb(.835,.16,.09);c.set_line_width(6.2);c.stroke();c.restore()
def out(path,S,draw):
    s=C.ImageSurface(C.FORMAT_ARGB32,S,S);c=C.Context(s);draw(c,S);s.write_to_png(path)
def round_(c,S):
    c.arc(S/2,S/2,S/2*.96,0,7);c.clip();c.save();k=108/72;c.translate(-S*(k-1)/2,-S*(k-1)/2);c.scale(k,k);bg(c,S);fg(c,S);c.restore()
for d,m in(('mdpi',1),('hdpi',1.5),('xhdpi',2),('xxhdpi',3),('xxxhdpi',4)):
    os.makedirs(f'res/mipmap-{d}',exist_ok=True);out(f'res/mipmap-{d}/ic.png',int(48*m),round_)
out('res/mipmap-xxhdpi/ic_bg.png',324,bg);out('res/mipmap-xxhdpi/ic_fg.png',324,fg)
out('../game/icon.png',192,round_);out('../game/icon-512.png',512,round_)
def full(c,S): bg(c,S);fg(c,S)
out('../game/icon-full.png',512,full);out('../game/icon-180.png',180,lambda c,S:(c.translate(-S*.18,-S*.18),c.scale(1.36,1.36),full(c,S)))
