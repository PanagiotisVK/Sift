exec(open("poses.py").read().split("# 1. flipping")[0])   # W D BR INK hat stache limb eyes BODY LEGS record shef out
def heart(x,y,s=1,c=BR): return f'<path transform="translate({x} {y}) scale({s})" d="M0 3.2 l-3.6 -3.4 a2.2 2.2 0 0 1 3.6 -2.6 a2.2 2.2 0 0 1 3.6 2.6 z" fill="{c}"/>'
def star(x,y,r=2.4,c=W): return f'<path d="M{x} {y-r} L{x+r*.3} {y-r*.3} L{x+r} {y} L{x+r*.3} {y+r*.3} L{x} {y+r} L{x-r*.3} {y+r*.3} L{x-r} {y} L{x-r*.3} {y-r*.3} z" fill="{c}"/>'
smile="".join(f'<path d="M{x-3.8} 48.4 q3.8 -4.7 7.6 0" stroke="{W}" stroke-width="2.6" stroke-linecap="round" fill="none"/>' for x in (50,68))
wink=f'<path d="M46.2 48.4 q3.8 -4.7 7.6 0" stroke="{W}" stroke-width="2.6" stroke-linecap="round" fill="none"/><circle cx="68" cy="47" r="3.2" fill="{W}"/>'
# 2. taste test: chef's spoon to the mustache, eyes shut, hearts; a "PASS" bin with a tossed record
spoon='<path d="M74 61.5 L96 49" stroke="#c69c6d" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="71" cy="62.5" rx="4.6" ry="2.8" transform="rotate(-28 71 62.5)" fill="#c69c6d"/><circle cx="71" cy="62" r="1.9" fill="#121214"/><circle cx="71" cy="62" r=".7" fill="#b8875a"/>'
bin_='<g><circle cx="21" cy="83" r="5.5" fill="#121214" stroke="#f4f4f5" stroke-width=".9"/><path d="M18 80 l3 3 l-1 3" stroke="#f4f4f5" stroke-width=".7" fill="none"/><path d="M12 86 h18 l-2 17 h-14 z" fill="#3f3f46"/><rect x="11" y="84.5" width="20" height="2.6" rx="1.2" fill="#52525b"/><text x="21" y="97" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="4.2" fill="#d4d4d8">PASS</text></g>'
out("pose-taste.svg","4 4 112 104", LEGS+limb("M41 57 q-9 4 -6 12")+limb("M79 57 q10 3 14 -4")+BODY+hat()+smile+stache()+spoon+heart(96,30,1.1)+heart(104,40,.8)+heart(88,22,.6)+bin_)
# 3. order up: slides a plate with a steaming record down the counter, bell on the side
counter='<rect x="60" y="80" width="78" height="5" rx="1.5" fill="#b8875a"/><rect x="62" y="85" width="74" height="18" fill="#1c1c20" stroke="#3f3f46" stroke-width=".8"/>'
plate='<ellipse cx="108" cy="79" rx="15" ry="3.4" fill="#e4e4e7"/><ellipse cx="108" cy="76.8" rx="9.5" ry="2.4" fill="#121214"/><ellipse cx="108" cy="76.8" rx="3.2" ry=".9" fill="#b8875a"/>'
steam="".join(f'<path d="M{x} 72 q-2 -3 0 -6 q2 -3 0 -6" stroke="#f4f4f5" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".75"/>' for x in (103,108,113))
speed="".join(f'<path d="M{x} {y} h{l}" stroke="#a1a1aa" stroke-width="1" stroke-linecap="round"/>' for x,y,l in ((84,74,8),(82,77.5,10),(86,71,6)))
bell='<path d="M126 78.5 a5 5 0 0 1 10 0 z" fill="#d4d4d8"/><rect x="124.5" y="78.3" width="13" height="1.8" rx=".8" fill="#a1a1aa"/><circle cx="131" cy="72.4" r="1" fill="#d4d4d8"/>'
out("pose-orderup.svg","6 4 134 104", LEGS+limb("M41 57 q-10 -6 -12 -16")+BODY+hat()+eyes("wide")+stache()+counter+limb("M79 57 q12 6 17 18")+plate+steam+speed+bell)
# 4. the reveal: platter in one hand, silver cover lifted high in the other, a glowing record underneath
platter='<ellipse cx="17" cy="54.5" rx="15" ry="3.2" fill="#d4d4d8"/><ellipse cx="17" cy="52.6" rx="9" ry="2.3" fill="#121214"/><ellipse cx="17" cy="52.6" rx="3" ry=".8" fill="#b8875a"/>'
glow=star(9,44,2.4)+star(27,42,3,"#d6a77a")+star(18,38,1.8)
cloche='<g transform="translate(12 -6) rotate(18 88 26)"><path d="M76 30 a12 11 0 0 1 24 0 z" fill="#d4d4d8"/><rect x="74.5" y="29.6" width="27" height="2" rx="1" fill="#a1a1aa"/><circle cx="88" cy="17.6" r="1.6" fill="#d4d4d8"/><path d="M80 25 q3 -6 8 -7" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>'
out("pose-reveal.svg","-6 -4 124 112", LEGS+limb("M41 57 q-10 2 -16 -1")+limb("M79 57 q13 -6 16 -22")+BODY+hat(-14)+wink+stache()+platter+glow+cloche)
# 5. POV: mind blown, hat launched off his head, mustache tingling
flying=f'<g transform="translate(6 -24) rotate(24 60 22)">{hat(0)}</g>'+"".join(f'<path d="M{x} {y} l{dx} {dy}" stroke="#a1a1aa" stroke-width="1.2" stroke-linecap="round"/>' for x,y,dx,dy in ((54,20,-3,6),(60,19,-1,7),(66,21,1,6)))
tingle="".join(f'<path d="M{x} {y} l{dx} {dy}" stroke="{c}" stroke-width="1.6" stroke-linecap="round"/>' for x,y,dx,dy,c in ((43,58,-5,-2,W),(43,61,-6,0,"#d6a77a"),(43,64,-5,2,W),(73,58,5,-2,W),(73,61,6,0,"#d6a77a"),(73,64,5,2,W)))
out("pose-blown.svg","4 -26 112 130", LEGS+limb("M41 57 q-12 -4 -13 -17")+limb("M79 57 q12 -4 13 -17")+BODY+eyes("wide")+stache()+tingle+flying+star(30,12,2.6,"#d6a77a")+star(92,8,2)+star(84,-12,1.6))
