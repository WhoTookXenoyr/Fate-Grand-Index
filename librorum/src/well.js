/* A map that isn't flat: the inside of a well with nine layers, seen from within, with the places on its wall. In the game this
   one is built out of moving pieces, so there's no picture of it to load; this is our own drawing, after what the game's looks
   like: forest with lakes and mountains, a ring of water, a green plain, jagged rock, a desert, a ridged cliff and a dark sea. Every point of
   the picture is a look at the wall. The camera hangs closer to the wall below it, so the land curves up on both sides.

   mount(view, {stops: [{k, a: where on the wall, from below, d: how deep}], end: how deep it goes, shut: [how far each of the
   four underworlds is still sealed, 1 to 0], night: the last map, over: the story is
   finished and the sun gone, at(layer): the one you're looking at, pad(): how much is covered at the bottom, seen(list): where every stop is now})
   -> the same handles as a flat map (map.js, pane), or null where the browser can't draw it (lost(): it turns out so later). */
"use strict";
(() => {
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
// how far below the middle the camera hangs, and where each layer ends (the ninth goes on)
const LOW = .27, ENDS = [2.3, 2.87, 4.7, 6.2, 8.3, 9.6, 11.6, 13];
// which layer a depth is in
const floor = (d) => ENDS.filter((e) => d >= e).length;
// the places of Nahui Mictlan by the game's number: how deep, in the layer they belong to, and on which side of the wall; the sections that open the four sealed layers, and what the layers are called. The last map of the chapter (NIGHT) has only two of the places and a look of its own
const NIGHT = 31103, DEEP = {31102: [.5, .34], 31103: [.95, .30], 31104: [1.25, .22], 31105: [1.7, .05], 31106: [2.6, -.18], 31190: [3.05, .04], 31107: [3.1, -.30], 31109: [3.42, .03], 31115: [3.42, .70], 31108: [3.9, -.20], 31111: [4.58, -.24], 31112: [5, .02], 31113: [6.55, .34], 31114: [7, .50], 31116: [7.3, -.42], 31117: [8.95, 0], 31118: [9.85, 0], 31119: [10.65, 0], 31122: [11.2, .02], 31124: [11.75, 0], 31125: [13.9, 0], 31126: [14.5, 0], 31150: [1.3, .02], 31173: [1.75, .26]}, SEALS = [3001303, 3001309, 3001315, 3001320], NAMES = ["Tl\u0101l\u014dc\u0101n", "Tlatlauhqui", "Chich\u00e9n Itz\u00e1", "Iztacc\u00edhuatl", "Tula", "Xoxoauhqui", "Metztitl\u00e1n", "Yayauhqui", "Xibalba"];
// the roads between them: which place you come from, the first of the list that you've been to
const UP = {31103: [31102], 31104: [31103], 31105: [31104], 31106: [31105], 31107: [31106], 31108: [31107, 31106], 31109: [31108], 31111: [31108], 31112: [31111], 31113: [31112], 31114: [31113, 31112], 31115: [31109], 31116: [31112], 31117: [31116, 31112], 31118: [31117], 31119: [31118], 31122: [31119], 31124: [31122], 31125: [31124], 31126: [31125], 31173: [31150]};
function roads(ids) {
  const has = new Set(ids.map(Number)), out = new Map(); if (!ids.every((i) => DEEP[i])) return null;
  for (let a of has) while (UP[a]) { const b = UP[a].find((x) => has.has(x)) || UP[a][UP[a].length - 1]; if (out.has(a)) break; out.set(a, [b, a]); a = b; }
  return [...out.values()];
}
const FS = `#version 300 es
precision highp float;precision highp sampler2D;uniform vec2 size,mid;uniform float foc,cam,roll,t,sun0;uniform vec4 shut,B,E;uniform sampler2D N,T,M,K;out vec4 o;
const float TAU=6.2831853,C=${LOW};
vec2 gx,gy; // how much wall one point of the screen covers, so the pictures stay calm far away
vec4 tx(sampler2D s,vec2 w,vec2 k){k.x/=TAU;return textureGrad(s,w*k,gx*k,gy*k);}
// the same without care for the slant: quick, and good enough for soft or raised things
float mip;vec4 tl(sampler2D s,vec2 w,vec2 k){k.x/=TAU;return textureLod(s,w*k,mip+log2(k.y));}
float hit(vec2 u,float R){float A=dot(u,u)+1e-7,b=C*u.y;return(-b+sqrt(b*b+A*(R*R-C*C)))/A;}
int layer(float D){return int(dot(step(B,vec4(D)),vec4(1.))+dot(step(E,vec4(D)),vec4(1.))+.5);}
float ends(int i){return i<4?B[i]:E[i-4];}
// how high the wall stands at a place: mountains in chains, a whole layer of jagged rock, boulders in the sand, folds in the cliff
float chain(vec2 w){return smoothstep(.69,.80,tl(N,w+vec2(.7,.1),vec2(4.,1.25)).r);}
float inside(float D,float a,float b){return smoothstep(.0,.14,min(D-a,b-D));}
float fold(vec2 w){vec4 n=tl(N,w+vec2(0.,1.3),vec2(3.,.8));vec2 v=w+vec2((n.r-.5)*.07+(n.g-.5)*.02,0.);float a=abs(tl(N,v,vec2(13.,.10)).r*2.-1.),b=abs(tl(N,v+vec2(.3,.1),vec2(29.,.22)).a*2.-1.);return 1.-(sqrt(a)*.60+b*.40);}
// two sizes of crags stand between one another
const vec2 K1=vec2(7.,1.12),K2=vec2(15.,2.4);
vec2 crag(vec2 w){vec4 a=tl(K,w,K1),b=tl(K,w+vec2(.31,.17),K2);b.g*=.62;return a.g>b.g?vec2(a.g,a.r):vec2(b.g,b.r);}
float high(vec2 w){float D=w.y;
  if(D>B.z-.06&&D<B.w+.04)return crag(w).x*(1.-shut.y)*smoothstep(-.05,.30,D-B.z)*smoothstep(-.04,.02,B.w-D)*(.10+.15*tl(N,w,vec2(4.,.9)).r);
  if(D>E.x&&D<E.y){vec4 b=tl(M,w,vec2(17.,2.7));return smoothstep(.80,.82,b.b)*sqrt(max(0.,b.g-.30))*.034*inside(D,E.x,E.y)*(1.-shut.z);}
  if(D>E.z-.05&&D<E.w)return fold(w)*.050*inside(D,E.z-.1,E.w+.1)*(1.-shut.w);
  float in0=max(1.-smoothstep(B.x-.16,B.x,D),inside(D,B.y,B.z-.55)*.9);if(in0<.01)return 0.;float c=chain(w)*in0;return c<.01?0.:tl(M,w,vec2(11.,1.75)).g*c*.060;}
float puff(vec2 w,float k){w.x+=w.y*.35;vec4 a=tl(N,w,vec2(2.,.85)),b=tl(N,w+a.r*.12,vec2(6.,2.1)),c=tl(N,w+b.g*.05,vec2(19.,5.));return smoothstep(.50+k,.92+k*.5,a.b*.66+b.b*.36+(c.r-.5)*.26);}
#ifdef NIGHT
// the last map: the same wall, but closed in. A forest full of stars lies in the middle, and bark rises around it on every side
vec3 last(vec2 q,vec2 u,vec2 O){
  float s=hit(u,1.);vec2 p=O+u*s;float g=max(dot(p,u),.012);
  gx=vec2(s/foc,0.);gy=vec2(0.,s/foc/max(g,.05));mip=log2(256.*sqrt(gx.x*gy.y));vec2 w=vec2(atan(p.x,p.y)+roll,cam+s);w.x=mod(w.x+TAU*.5,TAU)-TAU*.5;
  vec4 n1=tx(N,w,vec2(6.,.96)),n2=tx(N,w,vec2(17.,2.7)),n3=tx(N,w,vec2(43.,6.9)),n4=tx(N,w,vec2(109.,17.));float lace=(n2.r-.5)*.30+(n3.r-.5)*.26+(n4.g-.5)*.22;
  // ground: deep blue, lighter and violet in places, sown with stars
  vec3 col=mix(vec3(.050,.075,.54),vec3(.19,.36,.94),smoothstep(.30,.75,n1.r*.6+n2.b*.4));col=mix(col,vec3(.36,.16,.78),smoothstep(.45,.75,n1.g*.7+n2.a*.3)*.75);col*=.82+.36*n3.a;
  // pools: turquoise, turning pink where the light falls; they branch like rivers
  float pink=smoothstep(.50,.76,n1.a*.6+n2.g*.25+n3.g*.15),lk=(1.-abs(n1.g*2.-1.))*.46+n1.b*.42+n2.b*.16+lace*.52,pool=smoothstep(.728,.740,lk);vec3 wet=mix(vec3(.16,.55,.74),vec3(.27,.74,.82),n2.a);wet=mix(wet,vec3(.76,.58,.80),pink*.85);wet+=vec3(.16)*(n3.g-.4);col=mix(col,vec3(.50,.36,.72),smoothstep(.703,.728,lk)*.6);col=mix(col,wet,pool);
  // trees stand in clumps like lace, thickest along the water, with a reddish rim against the light
  float tr=n1.a*.34+n1.r*.18+n2.a*.46+lace*1.15+.10*smoothstep(.58,.68,lk),free=1.-smoothstep(.728,.775,lk+(n4.a-.5)*.10),wood=smoothstep(.520,.535,tr)*free,rim=smoothstep(.470,.510,tr)*(1.-wood)*(1.-pool);vec4 leaf=tx(T,w,vec2(39.,6.2));
  vec3 tree=mix(vec3(.040,.048,.24),vec3(.115,.150,.58),smoothstep(.15,.85,leaf.r*.55+n4.r*.45)*(.50+.7*n3.b));tree=mix(tree,vec3(.40,.13,.44),smoothstep(.50,.74,n1.r*.6+n2.g*.4)*.60*(.35+leaf.r));col=mix(col,vec3(.36,.17,.56),rim*.50);col=mix(col,tree,wood*.92);
  // the valley of crystal: splinters that stand in every direction
  vec2 v=(w-vec2(0.,1.98))*vec2(1.,.86);float an=atan(v.y,v.x)/TAU,l=length(v),sp=textureLod(N,vec2(an*3.,.2),1.5).r*.55+textureLod(N,vec2(an*11.,.6),0.).g*.55,edge=.36*(.50+.70*sp),cry=smoothstep(edge,edge-.012,l);
  if(cry>.01){vec4 k1=textureLod(K,vec2(an*3.,l*.9),1.),k2=tx(K,w,vec2(34.,5.4)),k3=textureLod(N,vec2(an*23.,l*1.4),0.);float c=smoothstep(.02,.16,l),hi=mix(k2.r,k1.r*.45+k2.r*.30+k3.g*.30,c)+(n4.r-.5)*.25;vec3 ice=mix(vec3(.06,.36,.56),vec3(.20,.70,.76),smoothstep(.22,.52,hi));ice=mix(ice,vec3(.70,1.,.93),smoothstep(.58,.92,hi));ice=mix(ice,vec3(.16,.80,.52),smoothstep(.46,.72,n1.r*.5+n2.r*.5)*.50*smoothstep(edge,edge*.3,l));col=mix(col,ice*(.78+.35*smoothstep(edge,.0,l)),cry);}
  vec2 sc=w*vec2(52.,52.),id=floor(sc),f=fract(sc)-.5;float rn=fract(sin(dot(mod(id,vec2(289.)),vec2(12.99,78.23)))*43758.5);f+=vec2(rn-.5,fract(rn*57.)-.5)*.7;col+=vec3(.80,.90,1.)*smoothstep(.13,.02,length(f))*step(.92,rn)*(.35+.65*fract(rn*91.))*smoothstep(4.,1.2,s)*(1.-wood*.6);
  // a great root lies in front, with a hollow in it
  float fib=tx(N,vec2(w.x+w.y*.05,w.y),vec2(140.,1.3)).r,rx=w.x+sin(w.y*3.)*.02,rt=smoothstep(1.,.84,abs(rx)/(.125+.05*smoothstep(1.5,.9,w.y))+(fib-.5)*.45)*smoothstep(1.62,1.52,w.y+(fib-.5)*.55+abs(rx)*1.2);vec3 hollow=mix(vec3(.030,.030,.105),vec3(.33,.33,.66),smoothstep(.42,.80,fib)*smoothstep(.035,.12,abs(rx)));col=mix(col,hollow,rt*.97);
  // the arena: how far a place is from the middle, 1 at the foot of the bark
  vec2 e=vec2(w.x/.93,max(0.,w.y-1.35)/2.15);float th=atan(e.x,w.y>1.35?e.y:(w.y-1.35)*.62),r=length(e)+(n2.r-.5)*.07+(n4.r-.5)*.06;
  float T0=th*1.55,rr=length(e),n=textureLod(N,vec2(T0*.3,rr*.16),0.).r,x=T0+(n-.5)*.09,red=0.;const vec3 G[5]=vec3[5](vec3(-.98,.10,.9),vec3(-.52,.055,.7),vec3(-.13,.05,.55),vec3(.33,.07,.8),vec3(.86,.09,1.));for(int k=0;k<5;k++){float d=(th+(n-.5)*.10-G[k].x)/G[k].y;red+=exp(-d*d)*G[k].z;}
  float a1=1.-abs(textureLod(N,vec2(x*1.9,rr*.09),0.).r*2.-1.),a2=textureLod(N,vec2(x*6.7+rr*.10,rr*.20),0.).g,a3=1.-abs(textureLod(N,vec2(x*19.-rr*.20,rr*.42),0.).r*2.-1.),a4=textureLod(N,vec2(x*41.+rr*.3,rr*.7),0.).a,h=a1*.30+a2*.26+a3*.27+a4*.20;
  vec3 b=mix(vec3(.040,.040,.140),vec3(.40,.38,.70),smoothstep(.34,.90,h));b*=.42+.75*smoothstep(3.,1.05,rr);b=mix(b,b*.5+vec3(.72,.13,.24)*(.15+1.1*h*h),min(1.,red)*smoothstep(2.9,1.05,rr)*.85);
  float up=smoothstep(.97,1.02,r);col=mix(col,col*.62+vec3(.55,.12,.24)*(.35+.5*n3.r),min(1.,red)*smoothstep(.40,1.,rr)*(1.-up)*.60);col*=mix(1.,.62,smoothstep(.86,1.,r)*(1.-up));col=mix(col,b*mix(.45,1.,smoothstep(1.,1.16,r)),up);
  return col;}
void main(){
  vec2 q=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-mid;vec3 c=last(q,q/foc,vec2(0.,C));c=mix(c,c*c*(3.-2.*c),.35);vec2 e=gl_FragCoord.xy/size-.5;o=vec4(c*(1.-dot(e,e)*.55),1.);}
#else
void main(){
  vec2 q=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-mid,u=q/foc,O=vec2(0.,C);
  float s=hit(u,1.),S=s;vec2 p=O+u*s;float g=max(dot(p,u),.012);
  gx=vec2(s/foc,0.);gy=vec2(0.,s/foc/max(g,.05));mip=log2(256.*sqrt(gx.x*gy.y));vec2 w=vec2(atan(p.x,p.y)+roll,cam+s);
  // walk along the last bit of the look, to see what stands in front of the wall
  float rise=0.;if(s<8.){bool tall=w.y>B.z-.1&&w.y<B.w+.8;float TOP=tall?.24:.062;int n=tall?30:12;float len=min(TOP/g,1.8),x=s-len,st=len/float(n);
    for(int k=0;k<n;k++){x+=st;vec2 P=O+u*x;float up=1.-length(P),h=high(vec2(atan(P.x,P.y)+roll,cam+x));if(h>up){float a=x-st,b=x;for(int j=0;j<5;j++){float m=(a+b)*.5;P=O+u*m;if(high(vec2(atan(P.x,P.y)+roll,cam+m))>1.-length(P))b=m;else a=m;}s=b;break;}}
    p=O+u*s;w=vec2(atan(p.x,p.y)+roll,cam+s);rise=high(w);}
  vec4 n1=tx(N,w,vec2(3.,.50)),n2=tx(N,w,vec2(8.,1.9)),n3=tx(N,w,vec2(34.,6.2));
  // the borders between the layers aren't quite straight
  float D=w.y+(n1.r-.5)*.07+(n2.g-.5)*.035;int L=layer(D);float top=L==0?9.:D-ends(L-1),end=L==8?9.:ends(L)-D;if(L==4&&rise>.004){L=3;end=.02;}if(L==6&&end<.3&&rise>.0){L=7;top=.02;}
  // a roof of trees; the near ones stand up a little
  vec4 c0=tx(T,w,vec2(14.,2.23)),c1=tx(T,w-vec2(0.,(c0.g-.4)*.016/max(g,.2)),vec2(14.,2.23)),c2=tx(T,w.yx*vec2(TAU*.2,.2)+w*.3,vec2(TAU*4.7,4.7));
  float leaf=mix(c1.r,c2.r,.22),big=n1.r*.6+n2.r*.4;
  vec3 col;
  float lakes=L==4||L==6?n2.b*.62+n1.b*.38+(n3.r-.5)*.05:n1.b+(n2.r-.5)*(L==8?.40:.16)+(n3.r-.5)*(L==8?.07:.03),shore=L==4?.63:L==2?.775:L==6?.645:L==8?.635:.715,open=smoothstep(.10,.22,min(top,end));
  float lake=smoothstep(shore,shore+.006+s*.002,lakes)*open,bank=smoothstep(shore-.035,shore,lakes)*open;
  float bend=abs(n1.a-.5+(n2.g-.5)*.05),river=smoothstep(.011+s*.0012,.005,bend)*open*smoothstep(.36,.46,n1.g+n2.a*.1);
  float plain=smoothstep(.625,.64,n2.a*.55+n1.g*.45+(n3.g-.5)*.10);
  vec3 dark=vec3(.040,.135,.090),midc=vec3(.135,.370,.200),hi=vec3(.38,.60,.29),grass=vec3(.47,.60,.29),wet=L==4||L==6?vec3(.25,.58,.74):vec3(.27,.66,.83),stone=vec3(.70,.61,.57),deep=vec3(.20,.155,.18);
    if(L==2){dark=vec3(.055,.150,.075);midc=mix(midc,vec3(.20,.40,.16),.5);}
  if(L==8){dark=vec3(.045,.130,.140);midc=vec3(.095,.255,.245);hi=vec3(.19,.38,.35);grass=midc;wet=vec3(.190,.350,.47);stone=vec3(.20,.30,.32);deep=vec3(.03,.07,.09);plain=0.;}
  vec3 wood=mix(dark,midc,smoothstep(.05,.62,leaf));wood=mix(wood,hi,smoothstep(.55,1.,leaf)*(.45+.5*c1.b));wood*=.72+.62*big;wood=mix(wood,wood*vec3(1.22,1.10,.80),(c1.b-.4)*.5);
  float lime=L==2?smoothstep(.80,.74,end+(n2.r-.5)*.30):0.;grass=mix(grass,vec3(.45,.65,.30),lime);
  vec3 field=grass*(.72+.36*n3.r+.16*n2.g);field=mix(field,wood,smoothstep(.70,.86,c1.g*n3.b+c1.g*.35)*.8*(1.-lime));if(lime>0.){field=mix(field,grass*(.80+.30*tx(N,w,vec2(80.,13.)).r+.16*n3.g),lime);plain=max(plain,lime*1.13);lake*=1.-lime;bank*=1.-lime;river*=1.-lime;}
  col=mix(wood,field,plain*.88);
  // rock, lit from the depths where the sun hangs
  vec4 rk=tx(M,w,vec2(11.,1.75));float cr=n3.g*.5+tx(N,w,vec2(90.,15.)).g*.5;vec3 rock=mix(deep,stone,smoothstep(.14,.86,rk.r+(cr-.5)*.62));rock+=vec3(.16)*smoothstep(.72,.95,rk.g+(cr-.5)*.4);rock*=.80+.35*rk.b;
  float foot=L==3||L==5||L==7?0.:smoothstep(.003,.010,rise);col*=1.-.45*smoothstep(0.,.0035,rise)*(1.-foot);col=mix(col,rock,foot);lake*=1.-foot;river*=1.-foot;bank*=1.-foot;
  // water: a dark bank, a bright edge, and light on its ripples
  float rip=n3.a*.6+n2.g*.4;vec3 sea=wet*(.80+.30*rip)+vec3(.55)*smoothstep(.80,.95,n3.g)*.35;col=mix(col,col*.55,bank);col=mix(col,mix(sea,vec3(.80,.96,.98),smoothstep(shore+.022,shore+.004,lakes)*.55),lake);col=mix(col,wet*.80,river*.8);
  float foam=0.,sh=0.;if(L==1||L==3||L==5||L==7){vec3 land=col,flat0;sh=L==1?shut.x:L==3?shut.y:L==5?shut.z:L==7?shut.w:0.;float soft=n1.r*.5+n2.r*.35+n3.r*.15;
    if(L==1){vec4 a=tx(N,w+vec2(0.,(n2.r-.5)*.07),vec2(3.,3.6)),b=tx(N,w+vec2(.4,(n2.a-.5)*.08),vec2(6.,6.));float br=max(smoothstep(.075,.012,abs(a.r-.5)),smoothstep(.055,.008,abs(b.b-.5))*.85);br=max(br,smoothstep(.050,.008,abs(a.b-.46))*.8);br*=smoothstep(.30,.62,n3.r*.6+n2.g*.5);
      land=mix(vec3(.135,.40,.50),vec3(.34,.70,.80),smoothstep(.3,.75,a.g*.6+n3.r*.3+n2.b*.2));land=mix(land,vec3(.90,1.,1.),clamp(br,0.,1.)*.90);land=mix(land,wood*1.05,smoothstep(.665,.685,b.a*.62+n1.r*.20+n3.g*.22));foam=smoothstep(.060,.018,min(top,end)+(n3.r-.5)*.03);land=mix(land,vec3(.82,.98,1.),foam*.85);flat0=vec3(.42,.055,.080)*(.82+.36*soft);}
    if(L==3){vec2 k=crag(w);float grit=tx(N,w,vec2(60.,3.)).r*.6+cr*.4,li=k.y+.04+(grit-.5)*.55;land=mix(vec3(.080,.098,.135),vec3(.300,.345,.420),smoothstep(.10,.50,li));land=mix(land,vec3(.74,.79,.85),smoothstep(.52,.92,li));
      land*=.50+.75*smoothstep(.0,.55,k.x);land=mix(land,vec3(.74,.82,.86),smoothstep(.52,.84,n2.b*.6+n1.r*.4)*smoothstep(.42,.06,k.x)*.75);flat0=vec3(.70,.86,.86)*(.80+.34*soft);}
    if(L==5){float du=n2.r*.5+n1.g*.5;land=vec3(.77,.685,.53)*(.84+.18*n1.r+.10*n3.r+.08*cr);land=mix(land,vec3(.60,.525,.40),smoothstep(.50,.66,du)*.42);land*=clamp(1.+(n2.r-tx(N,w+vec2(-.03,.02),vec2(8.,1.9)).r)*.9,.80,1.12);
      vec4 b=tx(M,w,vec2(17.,2.7));float st=smoothstep(.0010,.0045,rise);land*=1.-.30*smoothstep(0.,.0012,rise)*(1.-st);land=mix(land,mix(vec3(.31,.27,.25),vec3(.70,.645,.58),smoothstep(.15,.72,b.r+(cr-.5)*.9+rise*7.)),st);
      for(int k=0;k<2;k++){vec2 c=vec2(k==0?0.:2.3,E.x+(k==0?1.02:.55)),v=w-c;v.x=mod(v.x+TAU*.5,TAU)-TAU*.5;float l=length(v)*(1.+(n3.r-.5)*.28)/.13;if(l<1.6){float rim=smoothstep(1.35,1.,l)*smoothstep(.62,.95,l);land=mix(land,mix(vec3(.33,.28,.23),vec3(.88,.80,.66),smoothstep(-.6,.6,(v.x*.5-v.y)/.13*(l>1.?1.:-1.)+(cr-.5))),rim);land=mix(land,vec3(.26,.215,.17)*(.7+.6*cr),smoothstep(.80,.68,l));land=mix(land,mix(vec3(.13,.38,.48),vec3(.42,.76,.80),n3.a*.7+.2*l),smoothstep(.60,.56,l));}}
      land=mix(land,wood,smoothstep(.10,.03,min(top,end)+(n2.a-.5)*.16)*.9);flat0=vec3(.15,.43,.39)*(.82+.36*soft);}
    if(L==7){float f0=fold(w),f1=fold(w+vec2(-.010,.002)),li=.48+(f0-f1)*1.7+(cr-.5)*.26+(n2.r-.5)*.12;land=mix(vec3(.205,.205,.220),vec3(.640,.620,.615),smoothstep(.0,1.,li))*(.62+.52*smoothstep(.05,.75,f0))*(.88+.24*n1.r);flat0=vec3(.055,.055,.075)*(.75+.5*soft);}
    col=mix(land,flat0,sh);}
  // every layer begins under the edge of the one above
  col*=mix(.42+.58*smoothstep(-.004,.075,top),1.,foam*(1.-sh)*.8);col*=1.-.30*smoothstep(.030,.0,end);
  // clouds hang in the air between you and the wall, and lay their shade on it
  float sky=L==0?1.:L==2?.80:L==3?.55:L==4?1.:L==5?.18:L==6?.95:L==7?.30:.08;sky*=smoothstep(.0,.35,s);
  if(sky>.01){float v=t*.006;col*=1.-.34*puff(w+vec2(v-.05,.10),.02)*sky*smoothstep(.2,.8,s);
    for(int k=0;k<2;k++){float R=k==0?.92:.82,x=hit(u,R);vec2 P=O+u*x,W=vec2(atan(P.x,P.y)+roll+v*(k==0?1.:1.7)+float(k)*1.9,cam+x+float(k)*2.3);float d=puff(W,k==0?.0:.07)*sky*smoothstep(.15,.6,x);
      float sun=clamp((d-puff(W+vec2(-.03,.06),k==0?.0:.07))*1.6+.5,0.,1.);col=mix(col,mix(vec3(.60,.70,.72),vec3(.97,1.,1.),sun*.6+.4*d),d*(k==0?.86:.70));}}
  // the air gets thicker with the distance
  float far=1.-exp(-max(0.,S-1.9)*mix(.16,.30,smoothstep(8.5,12.5,cam))),low=smoothstep(8.5,12.,cam+min(S,2.)*.4);vec3 air=mix(vec3(.21,.51,.48),vec3(.075,.235,.240),low);col=mix(col,air,far*.93);
  // below the cliff, light falls in thin rays towards the bottom
  if(low>.5){float ray=smoothstep(.52,.84,textureLod(N,vec2(w.x/TAU*41.,S*.03),0.).g*.62+textureLod(N,vec2(w.x/TAU*97.,S*.09+.4),0.).a*.42);col+=vec3(.42,.66,.64)*ray*smoothstep(1.7,3.6,S)*smoothstep(22.,6.,S)*(low-.5)*.62;}
  // the sun hangs in the middle of the well, until you're below it
  float sz=max(6.4-cam,2.8),sv=(1.-smoothstep(4.5,5.3,cam))*sun0;vec2 sp=(q-vec2(0.,-C*foc/sz))/foc;float sd=length(sp)*sz;col=mix(col,vec3(1.),smoothstep(.175,.160,sd)*sv);col+=vec3(.80,1.,.96)*(exp(-sd*sd*9.)*.34+exp(-sd*2.2)*.16)*sv;
  col=mix(col,col*col*(3.-2.*col),.32);vec2 e=gl_FragCoord.xy/size-.5;col*=1.-dot(e,e)*.45;o=vec4(col,1.);
}
#endif`;
/* two small pictures that fit onto themselves on every side: a roof of trees from above, and mountains. Red is how much light
   falls on it, green how high it is, blue a number of its own for every tree or mountain. */
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tile(S, n, one) {
  const d = new Uint8Array(S * S * 4), rnd = dice(n * 977 + 3), seeds = Array.from({length: n * n}, () => [rnd(), rnd(), rnd(), rnd(), rnd()]), h = new Float32Array(S * S), id = new Float32Array(S * S), g = noise();
  const at = (x, y) => g[((y & 255) * 256 + (x & 255)) * 4 + 1] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x / S * n, Y = y / S * n, cx = X | 0, cy = Y | 0; let best = 0, who = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = seeds[((cy + j + n) % n) * n + (cx + i + n) % n], v = one(X - cx - i - .5 - (q[0] - .5) * .8, Y - cy - j - .5 - (q[1] - .5) * .8, q); if (v > best) { best = v; who = q[4]; } }
    h[y * S + x] = best; id[y * S + x] = who;
  }
  return {S: S, h: h, id: id, at: at, d: d};
}
function lit({S, h, id, at, d}, steep, rough, base) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, v = h[i], dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x], l = (dx * .62 - dy * .78) * steep, k = Math.sqrt(1 + (dx * dx + dy * dy) * steep * steep), r = (at(x, y) - .5) * rough;
    d[i * 4] = 255 * Math.min(1, Math.max(0, base(v) + l / k * .5 + r)); d[i * 4 + 1] = 255 * Math.min(1, v); d[i * 4 + 2] = 255 * id[i]; d[i * 4 + 3] = 255; }
  return d;
}
const trees = (S) => lit(tile(S, 34, (x, y, q) => { if (x * x + y * y > .87) return 0; const a = Math.atan2(y, x), r = (.50 + q[2] * .30) * (1 + .10 * Math.sin(a * 5 + q[3] * 9) + .06 * Math.sin(a * 9 + q[0] * 9)), k = 1 - (x * x + y * y) / (r * r); return k > 0 ? Math.sqrt(k) * (.55 + q[3] * .45) : 0; }), S / 34 * .55, .22, (v) => .12 + v * .50);
const peaks = (S) => { const g = noise(), n = (x, y) => g[(((y * 41 + 900 | 0) & 255) * 256 + ((x * 41 + 900 | 0) & 255)) * 4 + 1] / 255;
  return lit(tile(S, 8, (x, y, q) => { if (x * x + y * y > 1.31) return 0; const a = Math.atan2(y, x), l = Math.hypot(x, y), e = n(x + q[0] * 6, y + q[1] * 6), r = (.52 + q[2] * .36) * (1 + .20 * Math.sin(a * 3 + q[3] * 9 + l * 2) + .10 * Math.sin(a * 5 + q[0] * 9 - l * 4)), k = 1 - l / r; return k > 0 ? Math.pow(k, .9) * (.60 + q[3] * .40) * (.80 + .36 * e) : 0; }), S / 8 * .62, .20, (v) => .34 + v * .30); };
// crags: every one a few flat faces that meet in a point
const crags = (S) => lit(tile(S, 7, (x, y, q) => {
  const F = q.f || (q.f = [0, 1, 2, 3, 4].map((f) => { const a = q[3] * 6.28 + f * 1.257 + Math.sin(q[0] * 40 + f * 9) * .35, r = .52 + .24 * Math.sin(q[1] * 50 + f * 7); return [Math.cos(a) / r, Math.sin(a) / r]; }));
  let m = 0; for (let f = 0; f < 5; f++) { const v = x * F[f][0] + y * F[f][1]; if (v > m) m = v; } return m < 1 ? (1 - m) * (.45 + q[2] * .55) : 0; }), S / 7 * .60, .10, () => .44);
// clouds of noise in the four colours of one picture that fits onto itself on every side
let grain = null;
function noise(S = 256) {
  if (grain) return grain; const d = grain = new Uint8Array(S * S * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lay = (from, n, ridge) => { const v = new Float32Array(S * S); let amp = 1, sum = 0;
    for (let o = 0, p = from; o < n && p <= S / 2; o++, p *= 2, amp *= .52) { const g = Float32Array.from({length: p * p}, rnd), st = S / p; sum += amp;
      for (let y = 0; y < S; y++) { const fy = y / st, y0 = fy | 0, y1 = (y0 + 1) % p; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty); for (let x = 0; x < S; x++) { const fx = x / st, x0 = fx | 0, x1 = (x0 + 1) % p; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx); const a = g[y0 * p + x0], b = g[y0 * p + x1], c = g[y1 * p + x0], e = g[y1 * p + x1], q = a + (b - a) * tx + (c - a) * ty + (a - b - c + e) * tx * ty; v[y * S + x] += amp * (ridge ? 1 - Math.abs(q * 2 - 1) : q); } } }
    let lo = 1e9, hi = -1e9; for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; } for (let i = 0; i < v.length; i++) v[i] = (v[i] - lo) / (hi - lo); return v; };
  [lay(4, 6), lay(8, 5), lay(4, 6), lay(3, 4)].forEach((v, k) => { for (let i = 0; i < v.length; i++) d[i * 4 + k] = v[i] * 255; }); return d;
}

// the four small pictures, made one at a time so that the page can breathe in between
const paint = [], MAKE = [noise, () => trees(512), () => peaks(512), () => crags(512)];
function mount(view, o) {
  const cv = document.createElement("canvas"); cv.className = "wl"; let gl = null; try { gl = cv.getContext("webgl2", {antialias: false, alpha: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: !window.FGL_SOFT}); } catch (e) { /* none */ } if (!gl) return null;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); return x; }, pr = gl.createProgram(); sh(gl.VERTEX_SHADER, VS); const quick = gl.getExtension("KHR_parallel_shader_compile"), fs = sh(gl.FRAGMENT_SHADER, o.night ? FS.replace("\n", "\n#define NIGHT\n") : FS); gl.linkProgram(pr);
  // the drawing gets ready while the page goes on: u stays empty until then
  let u = null;
  const tex = (unit, S, d) => { gl.activeTexture(gl.TEXTURE0 + unit); const X = gl.TEXTURE_2D; gl.bindTexture(X, gl.createTexture()); gl.texImage2D(X, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(X, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(X); const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x && !window.FGL_SOFT) gl.texParameterf(X, x.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  const begin = () => {
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(fs)); return false; }
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const lp = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    paint.forEach((d, i) => tex(i, i ? 512 : 256, d)); u = Object.fromEntries(["size", "mid", "foc", "cam", "roll", "t", "sun0", "B", "E", "shut", "N", "T", "M", "K"].map((n) => [n, gl.getUniformLocation(pr, n)])); return true;
  };
  const wait = () => {
    if (gone) return; if (paint.length < MAKE.length) { paint.push(MAKE[paint.length]()); setTimeout(wait); return; }
    if (quick && !gl.getProgramParameter(pr, quick.COMPLETION_STATUS_KHR)) { setTimeout(wait, 16); return; }
    if (begin()) { put(); cv.classList.add("on"); } else { end(); if (o.lost) o.lost(); }
  };
  view.prepend(cv); const over = document.createElement("canvas"); over.className = "wl way"; cv.after(over); const pen = over.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, BASE = o.end + (o.night ? .1 : .6);
  let W = 0, H = 0, z = 0, roll = 0, shut = o.shut, fly = 0, beat = 0, moved = 0, shown = true, last = 0, gone = false, sharp = window.FGL_SOFT || 1, slow = 0, tick = 0;
  // the middle of the well on the screen, and how far the camera stays from a place so that it stands well above the bar
  const lens = () => ({x: W / 2, y: H * (o.night ? -.05 : .17), f: Math.min(H * .86, W * 1.05)}), NEAR = () => { const l = lens(); return l.f * (1 - LOW) / ((H - o.pad()) * .72 - l.y); };
  const spot = (a, d, l) => { const x = d - z; if (x < .12) return null; const b = a - roll; return [l.x + Math.sin(b) * l.f / x, l.y + (Math.cos(b) - LOW) * l.f / x, x]; };
  function put() {
    if (!W || gone) return; const l = lens(), k = cv.width / W, s = (n, ...v) => gl["uniform" + v.length + "f"](u[n], ...v);
    if (u) { s("size", cv.width, cv.height); s("mid", l.x * k, l.y * k); s("foc", l.f * k); s("cam", z); s("roll", roll); s("sun0", o.over || o.night ? 0 : 1); s("t", still ? 0 : performance.now() / 1000); s("shut", ...shut); s("B", ...ENDS.slice(0, 4)); s("E", ...ENDS.slice(4)); gl.uniform1i(u.N, 0); gl.uniform1i(u.T, 1); gl.uniform1i(u.M, 2); gl.uniform1i(u.K, 3); gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    // the way from stop to stop: a white line along the wall that gets thinner with the distance
    const g = over.width / W; pen.setTransform(g, 0, 0, g, 0, 0); pen.clearRect(0, 0, W, H); pen.lineCap = "round";
    for (const [c, m] of [["#10151d", 1.7], ["#fff", 1]]) for (const [p, q] of o.way) {
      const n = Math.max(8, Math.round(Math.hypot((q.a - p.a) * 1.1, q.d - p.d) * 14)); let a = null; pen.strokeStyle = c;
      for (let i = 0; i <= n; i++) { const e = i / n, b = spot(p.a + (q.a - p.a) * e, p.d + (q.d - p.d) * e, l); if (a && b && b[2] < 12) { pen.globalAlpha = Math.min(1, (b[2] - .12) * 4) * Math.min(1, 2.6 - b[2] / 5) * (m > 1 ? .35 : .96); pen.lineWidth = Math.min(6, Math.max(1, 5.2 / b[2])) * m; pen.beginPath(); pen.moveTo(a[0], a[1]); pen.lineTo(b[0], b[1]); pen.stroke(); } a = b; }
    }
    pen.globalAlpha = 1; const n = NEAR(); if (o.at) o.at(floor(z + n)); o.seen(o.stops.map((p) => { const b = spot(p.a, p.d, l), v = b && b[2] / n; return b && {k: p.k, x: b[0], y: b[1], s: Math.min(1.4, 1.12 / v), o: Math.min(1, Math.max(0, (v - .28) * 5)) * Math.min(1, Math.max(0, 3.2 - v / 2.4)), z: Math.round(1000 - b[2] * 50)}; }));
  }
  const clamp = () => { z = Math.min(BASE - NEAR(), Math.max(-NEAR() - .5, z)); }, now = () => { clamp(); put(); };
  const fit = () => { if (!view.clientWidth) return; W = view.clientWidth; H = view.clientHeight; const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H))) * sharp; cv.width = Math.round(W * k); cv.height = Math.round(H * k); const g = Math.min(2, devicePixelRatio || 1); over.width = W * g; over.height = H * g; now(); };
  const near = (a) => { const T = Math.PI * 2; return roll + ((a - roll) % T + T * 1.5) % T - Math.PI; };
  // the camera sinks, turns, or rises to a place; at once for whoever wants less motion
  const go = (a, d) => { cancelAnimationFrame(fly); roll = near(a); z = d - NEAR(); now(); };
  const glide = (a, d, ms = 1250, seal = shut) => {
    cancelAnimationFrame(fly); const t0 = performance.now(), z0 = z, r0 = roll, r1 = near(a), z1 = Math.min(BASE - NEAR(), d - NEAR()), m0 = shut; ms = still ? 0 : ms;
    const step = (n) => { const k = ms ? Math.min(1, (n - t0) / ms) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; z = z0 + (z1 - z0) * e; roll = r0 + (r1 - r0) * e; shut = m0.map((v, i) => v + (seal[i] - v) * e); put(); if (k < 1 && !gone) fly = requestAnimationFrame(step); }; step(t0 + (ms ? 1 : 0));
  };
  const zoom = (k) => glide(roll, z + NEAR() + (k > 1 ? .9 : -.9) * Math.abs(Math.log(k)) / .4, 420);
  const on = new Map();
  view.onpointerdown = (e) => { if (e.button) return; cancelAnimationFrame(fly); on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) moved = 0; };
  view.onpointermove = (e) => {
    const was = on.get(e.pointerId); if (!was) return; if (!e.buttons) return on.delete(e.pointerId); const n = [e.clientX, e.clientY], dx = n[0] - was[0], dy = n[1] - was[1];
    moved += Math.hypot(dx, dy); if (moved > 6 && !view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId); on.set(e.pointerId, n);
    if (on.size === 2) { const q = [...on].find(([k]) => k !== e.pointerId)[1], f = (p) => Math.hypot(p[0] - q[0], p[1] - q[1]); z += (f(n) - f(was)) * .012; } else { roll -= dx / (H * .5); z += dy / H * 2.6; } now();
  };
  view.onpointerup = view.onpointercancel = (e) => { on.delete(e.pointerId); };
  view.onwheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); cancelAnimationFrame(fly); z -= e.deltaY * .004; now(); };
  view.onkeydown = (e) => { const s = {ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .35], ArrowDown: [0, -.35]}[e.key]; if (s) { e.preventDefault(); roll += s[0]; z += s[1]; now(); } else if (e.key === "+" || e.key === "=") zoom(1.5); else if (e.key === "-") zoom(1 / 1.5); };
  view.onscroll = () => { view.scrollLeft = view.scrollTop = 0; };
  // the clouds keep drifting, about twenty times a second, only while you can see them
  const loop = (n) => {
    if (!view.isConnected || !cv.isConnected) return end(); beat = requestAnimationFrame(loop); if (!shown || document.hidden || !u) { last = tick = 0; return; }
    // a machine that can't keep up gets a softer picture
    slow = tick && n - tick > 45 ? slow + 1 : Math.max(0, slow - .15); tick = n; if (slow > 9 && sharp > .3) { sharp *= .72; slow = 0; return fit(); } if (n - last >= 48) { last = n; put(); }
  };
  const eyes = new IntersectionObserver((l) => { shown = l[l.length - 1].isIntersecting; }); eyes.observe(view); const wide = new ResizeObserver(() => { if (view.isConnected) fit(); }); wide.observe(view);
  function end() { if (gone) return; gone = true; cancelAnimationFrame(beat); cancelAnimationFrame(fly); eyes.disconnect(); wide.disconnect(); cv.remove(); over.remove(); const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!gone) { end(); if (o.lost) o.lost(); } });
  fit(); wait(); if (!still) beat = requestAnimationFrame(loop);
  return {fit: fit, go: go, glide: glide, zoom: zoom, all: () => glide(0, Math.min(1.5, ...o.stops.map((p) => p.d)) - .1, 1500), dragged: () => moved > 6, end: end, ready: () => !!u, look: () => ({z: z, roll: roll, shut: shut})};
}
window.FGL_WELL = {mount: mount, noise: noise, deep: DEEP, seals: SEALS, roads: roads, night: NIGHT, names: NAMES, floor: floor, from: (i) => i ? ENDS[i - 1] : 0, to: (i) => ENDS[i]};
})();
