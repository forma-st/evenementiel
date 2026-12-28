/* Assistant technique sono & lumière (CRM). Configuration injectée par le serveur dans window.SONO :
   prestation, parc matériel, réglages personnalisés, état enregistré. Sans prestation : outil libre, enregistré sur l'appareil. */
(function(){
"use strict";
var CFG=window.SONO||{},DEFS=CFG.defs||{SRC:{},SOS:{},MOOD:{}},$=function(i){return document.getElementById(i);};
var DOS=CFG.dossier||null,KEY="sono-v3-"+(DOS?DOS.id:"libre"),SIMPLE="sono-simple";
var TYPES={dj:["Soirée DJ","Mariage, anniversaire"],ceremonie:["Cérémonie","Discours, cocktail"],groupe:["Groupe live","Concert, scène"],conference:["Conférence","Plusieurs orateurs"]};
var PERS=[[80,"Moins de 80"],[200,"80 à 200"],[300,"200 à 300"],[400,"300 à 400"],[800,"Plus de 400"]];
var CON={flow8:"Flow 8",rane:"Contrôleur seul",x32:"X32 Rack"};
/* parc par défaut (avant que les fiches matériel du CRM soient renseignées) */
var TOPS={trouper:["Alto Trouper",60],ts210:["Alto TS210",120],ts312:["Alto TS312",250],srm:["Mackie SRM 12",400]};
var SUBS={none:["Aucun",60],s12:["Alto et dB 12",200],pio:["Pioneer 15",180],t15:["Thump 15",300],mix:["Thump et Pioneer",430],t18:["Thump 18, à venir",350]};
var CANDS=[["trouper","none",0],["ts210","none",0],["ts210","s12",1],["ts312","t15",1],["ts312","s12",2],["ts312","t15",2],["srm","t15",2],["srm","mix",3]];
/* nom, stock, watts par appareil, canaux DMX connus, rôle, unités par lot */
var FX={ez:["6 PAR BoomTone EZ Box",1,0,0,"par",6],parp:["6 PAR Phocea sur batterie",2,0,0,"par",6],wash:["Lyre Area Wash 4x40W",4,160,15,"wash",1],s30:["Lyre spot 30 BoomTone",4,30,0,"lyre",1],s90:["Lyre spot 90 BoomTone",2,90,0,"lyre",1],mini:["Lyre Mini Fusion 150W",2,150,0,"lyre",1],bsw:["Lyre BSW 150W",2,150,0,"lyre",1],b100:["Lyre beam 100W",4,100,0,"lyre",1],b250:["Lyre beam 250W",2,250,0,"lyre",1],fusx:["Lyre Fusion X 350W",2,350,0,"lyre",1],cmy:["Lyre Beamrock CMY 380W",2,380,0,"lyre",1],pix:["Quad Pix x6 Phocea",2,60,0,"pix",1],haz:["Machine à brouillard Hazer",1,750,0,"fum",1],fum:["Machine à fumée 1000",2,750,0,"fum",1],lourd:["Fumée lourde Cirrus 1000",1,750,0,"fum",1]};
var ROLE={par:"Couleur sur les murs",wash:"Bain de couleur sur la piste",lyre:"Faisceaux et motifs",pix:"Effets devant la régie",fum:"Rend les faisceaux visibles"};
var LV={dj:[{},{ez:1,s30:2},{ez:1,wash:4,mini:2,haz:1},{ez:1,parp:1,wash:4,fusx:2,b250:2,pix:1,haz:1}],ceremonie:[{},{ez:1},{ez:1,parp:1},{ez:1,parp:2}],groupe:[{},{ez:1,wash:2},{parp:1,wash:4,b100:4,haz:1},{parp:2,wash:4,b250:2,cmy:2,pix:2,haz:1}],conference:[{},{ez:1},{ez:1,parp:1},{ez:1,parp:1,wash:2}]};
/* parc du CRM : remplace le parc par défaut dès qu'une fiche matériel a un rôle technique */
var STOCK={},EQ={},PT=false,PL=false,P=CFG.parc||{};
if(P.tops&&Object.keys(P.tops).length){PT=true;TOPS={};SUBS={none:["Aucun",60]};Object.keys(P.tops).forEach(function(k){var t=P.tops[k];TOPS[k]=[t.name,t.cap];STOCK[k]=t.stock;EQ[k]=t.id;});Object.keys(P.subs||{}).forEach(function(k){var t=P.subs[k];SUBS[k]=[t.name,t.cap];STOCK[k]=t.stock;EQ[k]=t.id;});
 CANDS=[];Object.keys(TOPS).filter(function(k){return STOCK[k]>=2;}).forEach(function(t){CANDS.push([t,"none",0]);Object.keys(SUBS).forEach(function(s){if(s==="none")return;for(var n=1;n<=Math.min(2,STOCK[s]);n++)CANDS.push([t,s,n]);});});
 CANDS.sort(function(a,b){return TOPS[a[0]][1]-TOPS[b[0]][1]||(a[2]?SUBS[a[1]][1]*a[2]:0)-(b[2]?SUBS[b[1]][1]*b[2]:0);});}
if(P.fx&&Object.keys(P.fx).length){PL=true;FX={};Object.keys(P.fx).forEach(function(k){var f=P.fx[k];FX[k]=[f.name,f.stock,f.watts||0,f.dmx||0,f.role,f.units||1];EQ[k]=f.id;});}
var TARGET={dj:[{},{par:1,lyre:2},{par:1,wash:4,lyre:2,fum:1},{par:2,wash:4,lyre:4,pix:1,fum:1}],ceremonie:[{},{par:1},{par:2},{par:3}],groupe:[{},{par:1,wash:2},{par:1,wash:4,lyre:4,fum:1},{par:2,wash:4,lyre:4,pix:2,fum:1}],conference:[{},{par:1},{par:2},{par:2,wash:2}]};
var HEAVY=/lourde|cirrus|nuage|glace/i,HAZE=/hazer|brouillard/i;
function preset(t,L){var tg=TARGET[t][L],q={};Object.keys(tg).forEach(function(r){var need=tg[r]*(r==="par"?6:1),ks=Object.keys(FX).filter(function(k){return FX[k][4]===r&&!(r==="fum"&&HEAVY.test(FX[k][0]));});
 ks.sort(function(a,b){if(r==="lyre")return L>=3?FX[b][2]-FX[a][2]:FX[a][2]-FX[b][2];if(r==="fum")return(HAZE.test(FX[b][0])?1:0)-(HAZE.test(FX[a][0])?1:0);return FX[b][1]-FX[a][1];});
 ks.forEach(function(k){if(need<=0)return;var u=FX[k][5]||1,n=Math.min(Math.ceil(need/u),FX[k][1]);if(n>0){q[k]=n;need-=n*u;}});});return q;}

/* moment : couleurs, lyres, wash, PAR */
var MOOD=copy(DEFS.MOOD);
var KIND={micro:"Micros",musique:"Musique",facade:"Façade",retour:"Retours, rappels",data:"Réseau"};
var INST=[["chant","Chant","voix"],["choeur1","Chœur 1","voix","choeur"],["choeur2","Chœur 2","voix","choeur"],["gc","Grosse caisse","bat"],["cc","Caisse claire","bat"],["oh","Ambiance batterie","bat"],["basse","Basse","ins"],["gelec","Guitare élec","ins"],["gacou","Guitare acoustique","ins"],["clavier","Clavier","ins"],["sax","Saxophone","ins"]];
/* hpf en Hz, b = [fréquence, dB, largeur en octaves], s = en clair */
var SRC=copy(DEFS.SRC);
var SOS=copy(DEFS.SOS);
/* réglages personnalisés (Matériel › Réglages techniques) */
var OV=CFG.over||{};
if(OV.src)Object.keys(OV.src).forEach(function(k){if(SRC[k])SRC[k]=Object.assign({},SRC[k],OV.src[k]);});
if(OV.sos)Object.keys(OV.sos).forEach(function(k){if(SOS[k]&&OV.sos[k]&&OV.sos[k].length)SOS[k]=[SOS[k][0],OV.sos[k]];});
if(OV.mood)Object.keys(OV.mood).forEach(function(t){var L=OV.mood[t];if(MOOD[t]&&L&&L.length)MOOD[t]=L.map(function(m,i){var o=MOOD[t].filter(function(x){return x[0].toLowerCase()===m[0].toLowerCase();})[0]||MOOD[t][i%MOOD[t].length];return[m[0],o[1],m[1],m[2],m[3]];});});

var DEF={simple:false,theme:"",type:"dj",pers:200,lieu:"salle",console:"flow8",ctrl:"rane",tops:"srm",subs:"t15",nsub:2,lvl:-1,lq:null,nuage:"non",mood:0,dmx:{},mics:2,kind:"hf",live:"non",musique:"cable",s16:"oui",retours:2,rappels:"non",inst:{chant:1,choeur1:1,gc:1,cc:1,basse:1,gelec:1},plug:{},load:{},tuned:{},cur:"",ch:0,delay:{temp:20,marge:10,lat:0,d:[15,0]}};
if(PT){DEF.tops=CANDS.length?CANDS[CANDS.length-1][0]:Object.keys(TOPS)[0];DEF.subs=Object.keys(SUBS).filter(function(k){return k!=="none";})[0]||"none";}
var st,undo=null,sos=null,tt,stamp=0,timer=null,sent=0;
function copy(o){return JSON.parse(JSON.stringify(o));}
function local(){try{return JSON.parse(localStorage.getItem(KEY));}catch(e){return null;}}
function load(){var l=local(),srv=CFG.state,base=copy(DEF);
 if(CFG.prefill)Object.assign(base,CFG.prefill);
 var pick=srv&&(!l||!l.at||(CFG.savedAt||0)>=l.at)?srv:l&&l.st;stamp=pick===srv?(CFG.savedAt||0):(l&&l.at)||0;
 st=Object.assign(base,pick||{});
 try{var s=localStorage.getItem(SIMPLE);if(s!=null)st.simple=s==="1";var th=localStorage.getItem("sono-theme");if(th)st.theme=th;}catch(e){}
 if(l&&l.at&&stamp===l.at&&DOS&&l.at>(CFG.savedAt||0))push();}
function status(t,w){var e=$("sync");if(!e)return;e.textContent=t;e.className="sync"+(w?" warn":"");}
function save(){stamp=Date.now();try{localStorage.setItem(KEY,JSON.stringify({st:st,at:stamp}));}catch(e){}if(!DOS)return;clearTimeout(timer);status("…");timer=setTimeout(push,900);}
function push(){if(!DOS||!CFG.saveUrl)return;var at=stamp,body=copy(st);delete body.simple;delete body.theme;sent=at;
 fetch(CFG.saveUrl,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({state:body,at:at})}).then(function(r){if(!r.ok)throw new Error(r.status);if(sent===at)status("✓ Enregistré");}).catch(function(){status("Hors ligne : gardé sur cet appareil",true);});}
window.addEventListener("online",function(){if(DOS)push();});
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
function maxSub(){return PT?Math.min(2,STOCK[st.subs]||0):2;}
function norm(){var t=st.type;
 if(t==="ceremonie")st.console="flow8";if(t==="groupe")st.console="x32";if(t==="conference"&&st.console==="rane")st.console="flow8";
 if(t==="conference"){if([2,4,6,8].indexOf(st.mics)<0)st.mics=2;if(st.console==="flow8"&&st.mics>4)st.mics=4;}else if(st.mics>2)st.mics=2;
 if(st.console==="rane")st.live="non";if(!SUBS[st.subs])st.subs=DEF.subs;if(!TOPS[st.tops])st.tops=DEF.tops;
 if(PT){st.nsub=Math.max(1,Math.min(maxSub()||1,st.nsub||1));}else if(st.nsub!==1)st.nsub=2;
 if(st.mood>=MOOD[t].length)st.mood=0;
 if(st.lq){Object.keys(st.lq).forEach(function(k){if(!FX[k])delete st.lq[k];});}
 Object.keys(st.dmx).forEach(function(k){if(!FX[k])delete st.dmx[k];});}
function dance(){return st.type==="dj"||st.type==="groupe";}
function nb(){if(st.subs==="none")return 0;if(PT)return st.nsub;return st.subs==="pio"?1:st.subs==="mix"?3:st.nsub;}
function more(){var m=st.more;return PT&&m&&m.list&&m.list.length&&dance()&&m.k===[st.tops,st.subs,st.nsub].join("|")?m:null;}
function cap(t,s,n){if(n==null){if(more()&&t===st.tops&&s===st.subs)return Math.min(TOPS[t][1],more().sub)*(st.lieu==="dehors"?.6:1);n=nb();}var sub=s==="none"?SUBS.none[1]:PT?SUBS[s][1]*(n>=2?1.82:1):SUBS[s][1]*(n===1&&s!=="pio"?.55:1);return Math.min(TOPS[t][1],dance()?sub:9999)*(st.lieu==="dehors"?.6:1);}
function lvl(){return st.lvl>=0?st.lvl:st.pers<=80?1:st.pers<=300?2:3;}
function lights(){if(st.lq)return st.lq;var L=lvl(),q;if(PL){q=preset(st.type,L);if(st.lieu==="dehors")Object.keys(q).forEach(function(k){if(FX[k][4]==="fum"&&HAZE.test(FX[k][0]))delete q[k];});
  if(st.type==="dj"&&st.nuage==="oui"&&L){var h=Object.keys(FX).filter(function(k){return FX[k][4]==="fum"&&HEAVY.test(FX[k][0]);})[0];if(h)q[h]=1;}return q;}
 q=copy(LV[st.type][L]);if(st.lieu==="dehors")delete q.haz;if(st.type==="dj"&&st.nuage==="oui"&&L)q.lourd=1;return q;}
function djn(){return st.ctrl==="rane"?"Rane Performer":"Contrôleur DJ";}
function subName(){return SUBS[st.subs][0];}

function place(){var n=nb();return n===1?"Le caisson au sol, contre un mur ou près d'une tête. Pas au milieu de la piste.":n===3?"Les trois caissons côte à côte, au centre si la régie le permet.":st.subs==="s12"?"Les deux caissons côte à côte. Ce sont deux modèles différents : si le grave s'efface, inverse la phase d'un seul.":"Les deux caissons côte à côte : le grave est plus régulier que séparés à gauche et à droite.";}
function build(){
 var R=[],S=[],C=[],G=[],t=st.type,f=st.console==="flow8",x=st.console==="x32",ra=st.console==="rane",src=[],mid=[],out=[];
 function step(id,k,title,d,cable,q,e){S.push({id:id,k:k,t:title,d:d,c:cable||"",q:q||0,e:e||[]});}
 function mic(n){return x?"entrée "+n:ra?"entrée MIC "+n:(n<3?"entrée XLR "+n:"entrée "+n+" (XLR ou jack)");}
 var cn=ra?djn():CON[st.console],mo=ra?"MASTER":"MAIN",sb=st.subs!=="none"&&dance(),hasRet=(t==="groupe")||(st.live==="oui"&&t==="dj"),rap=st.rappels==="oui"&&!ra;
 step("pose","","Pose les enceintes","Devant les micros, jamais derrière. Aigus au-dessus des têtes du public."+(sb?" "+place():""));
 if(sb){var N=nb(),hp=st.subs==="pio"?"La sortie du Pioneer renvoie tout le signal : active le coupe-bas de la tête si elle en a un.":"Pars de la sortie passe-haut du caisson (HIGH PASS). La tête ne reçoit plus le grave, elle sonne plus propre.";
  if(N===1){step("subs","facade",cn+" vers le caisson","Sorties "+mo+" gauche et droite vers les deux entrées du même caisson.","XLR",2,[["con","s1"]]);step("tops","facade","Caisson vers les deux têtes",hp+" Une sortie par tête.","XLR",2,[["s1","tg"],["s1","td"]]);out.push(["s1",st.subs==="pio"?"Pioneer 15":"Caisson"]);}
  else{var fr="con";if(N===3){fr="s1";step("sub0","facade",cn+" vers le Pioneer","Sorties "+mo+" gauche et droite vers les deux entrées du Pioneer.","XLR",2,[["con","s1"]]);out.push(["s1","Pioneer 15"]);}
   step("subs","facade",(N===3?"Pioneer":cn)+" vers les caissons",N===3?"Ses deux sorties repartent vers un Thump chacune.":"Sorties "+mo+" gauche et droite, une par caisson.","XLR",2,[[fr,"sg"],[fr,"sd"]]);
   step("tops","facade","Caissons vers les têtes",hp,"XLR",2,[["sg","tg"],["sd","td"]]);if(N===2)out.push(["sg","Caisson\ngauche"]);}}
 else step("tops","facade",cn+" vers les enceintes","Sorties "+mo+" gauche et droite, une par enceinte.","XLR",2,[["con","tg"],["con","td"]]);
 if(t==="groupe"){
  var n=0,cnt={voix:0,bat:0,ins:0},w=st.s16==="oui"?"s16":"con",wn=st.s16==="oui"?"S16":"X32";
  INST.forEach(function(i){if(!st.inst[i[0]])return;n++;var two=i[0]==="oh"||i[0]==="clavier";cnt[i[2]]+=two?2:1;C.push({n:two?n+"/"+(n+1):""+n,name:i[1],k:i[3]||i[0],i:wn+" "+n+(two?" et "+(n+1):"")});if(two)n++;});
  if(st.s16==="oui"){step("s16","data","Relie le S16 au X32","Port AES50 A vers port AES50 A, enceintes éteintes. Voyant vert : c'est bon. Rouge : X32 en 48 kHz, synchronisation Internal.","Cat5e blindé",1,[["s16","con"]]);}
  [["voix","Voix","XLR"],["bat","Batterie","XLR"],["ins","Instruments","XLR"]].forEach(function(g){if(!cnt[g[0]])return;src.push([g[0],g[1]+"\n× "+cnt[g[0]]]);step(g[0],"micro",g[1]+" vers "+(st.s16==="oui"?"le S16":"le X32"),"Suis les numéros de l'onglet Régler : voie 1 sur l'entrée 1, et ainsi de suite."+(g[0]==="ins"?" Basse, clavier et guitare acoustique passent par un boîtier de direct.":""),g[2],cnt[g[0]],[[g[0],w]]);});
  src.push(["tel","Musique\nd'entracte"]);var en=st.s16==="oui"?17:n+1;C.push({n:en+"/"+(en+1),name:"Entracte",k:"musique",i:st.s16==="oui"?"X32 local 1 et 2":"X32 "+en+" et "+(en+1)});
  step("tel","musique","Musique d'entracte vers le X32",st.s16==="oui"?"Entrées locales 1 et 2 du X32 (voies 17 et 18).":"Entrées "+en+" et "+(en+1)+" du X32.","Mini-jack vers 2 XLR",1,[["tel","con"]]);
  if(n>16)G.push("Plus de 16 sources sur scène : utilise aussi les entrées locales du X32.");
  out.push(["ret","Retours\n× "+st.retours]);step("ret","retour","Retours de scène","Sorties 1 à "+st.retours+(st.s16==="oui"?" du S16":" du X32")+", dans l'ordre des bus.","XLR",st.retours,[[w,"ret"]]);
 }else{
  if(t==="conference"){src.push(["m1","Micros\n1 à "+st.mics]);step("m1","micro","Micros vers "+cn,"Un micro par entrée, de 1 à "+st.mics+"."+(x?" Active l'Automix : il baisse seul les micros qui ne parlent pas.":""),"XLR",st.mics,[["m1","con"]]);for(var i=1;i<=st.mics;i++)C.push({n:""+i,name:"Orateur "+i,k:"discours",i:mic(i)});}
  else{var hf=st.kind==="hf",se=st.kind==="serre",nm=t==="ceremonie"?"Officiant":"Micro principal";
   src.push(["m1",nm.replace(" ","\n")]);step("m1","micro",nm+" vers "+cn,(hf||se?"Récepteur sur l'"+mic(1)+", posé en vue du micro. 48 V coupé.":"Sur l'"+mic(1)+"."),"XLR",1,[["m1","con"]]);C.push({n:ra?"Mic 1":"1",name:nm,k:se?"serre":"discours",i:mic(1)});
   if(st.mics>1){src.push(["m2","Micro\ninvités"]);step("m2","micro","Micro invités vers "+cn,"Sur l'"+mic(2)+".","XLR",1,[["m2","con"]]);C.push({n:ra?"Mic 2":"2",name:"Invités",k:"invite",i:mic(2)});}
   if(hf)G.push("Micro sur l'émetteur Nux : la bande 2,4 GHz se remplit avec les téléphones des invités. Garde un micro filaire à portée de main.");}
  if(t==="dj"&&st.live==="oui"){var a=x?[7,8]:[3,4];src.push(["art","Artiste"]);step("art","micro","Artiste vers "+cn,"Voix ou saxophone sur l'"+mic(a[0])+", guitare sur l'"+mic(a[1])+".","XLR",2,[["art","con"]]);C.push({n:""+a[0],name:"Artiste",k:"chant",i:mic(a[0])},{n:""+a[1],name:"Guitare",k:"gacou",i:mic(a[1])});
   out.push(["ret","Retour\nartiste"]);step("ret","retour","Retour de l'artiste",f?"Sortie MON 1 de la Flow 8.":"Sortie du bus 1 du X32.",f?"Jack vers XLR":"XLR",1,[["con","ret"]]);}
  if(t==="dj"&&!ra){src.push(["dj",djn().replace(" ","\n")]);step("dj","musique",djn()+" vers "+cn,f?"Sorties master vers les entrées 5 et 6. Vu-mètre du contrôleur jamais dans le rouge.":"Sorties master vers les entrées 3 et 4, liées en stéréo.",f?"XLR vers jack":"XLR",2,[["dj","con"]]);C.push({n:f?"5/6":"3/4",name:"DJ",k:"musique",i:f?"jacks 5 et 6":"entrées 3 et 4"});}
  if(ra)C.push({n:"Decks",name:"DJ",k:"musique",i:"interne"});
  if(!ra){var bt=f&&(t==="dj"||st.musique==="bt"),pc=t==="conference";src.push(["tel",pc?"Ordi":t==="dj"?"Secours\ntéléphone":"Musique\ntéléphone"]);
   var nn=bt?"BT":f?"5/6":t==="dj"?"5/6":"9/10";
   step("tel","musique",(pc?"Ordinateur":"Téléphone")+(t==="dj"?" de secours":"")+" vers "+cn,bt?"En Bluetooth. Mode avion d'abord, puis réactive le Bluetooth : pas de sonnerie dans les enceintes.":"Sur les entrées "+nn.replace("/"," et ")+".",bt?"":f?"Mini-jack vers 2 jacks":"Mini-jack vers 2 XLR",bt?0:1,[["tel","con"]]);C.push({n:nn,name:t==="dj"?"Secours":pc?"Son ordi":"Musique",k:"musique",i:bt?"Bluetooth":"entrées "+nn.replace("/"," et ")});}
 }
 if(rap){out.push(["rap","Rappels"]);step("rap","retour","Enceintes de rappel",(f?"Sortie MON 2 de la Flow 8":"Une sortie libre du X32")+" vers le premier rappel, puis d'un rappel à l'autre. Calcule le retard dans Outils.",f?"Jack vers XLR":"XLR",1,[["con","rap"]]);S[S.length-1].x=1;}
 if(st.rappels==="oui"&&ra)G.push("Sans console, impossible de retarder les rappels : prends la Flow 8.");
 if(x){step("wifi","data","Routeur Wi-Fi sur le X32","Port Ethernet du X32 vers un port LAN du routeur. Connecte la tablette avant de t'éloigner.","Ethernet",1,[["wifi","con"]]);}
 step("on","","Allume dans l'ordre","Volumes à zéro. Sources, puis console, puis enceintes en dernier. Pour éteindre : enceintes en premier.");
 if(sb){if(nb()===2)out.push(["sd","Caisson\ndroit"]);}else{out.unshift(["tg","Enceinte\ngauche"]);out.push(["td","Enceinte\ndroite"]);}
 mid=[["con",cn.replace("Rane ","Rane\n")]];if(x)mid[t==="groupe"&&st.s16==="oui"?"unshift":"push"](["wifi","Routeur"]);
 R=[src];if(t==="groupe"&&st.s16==="oui")R.push([["s16","Boîtier S16"]]);R.push(mid);R.push(out);if(sb&&nb()===3)R.push([["sg","Thump\ngauche"],["sd","Thump\ndroit"]]);if(sb)R.push([["tg","Tête\ngauche"],["td","Tête\ndroite"]]);
 if(st.console==="flow8")G.push("Règle la Flow 8 à moins d'une dizaine de mètres : elle se pilote en Bluetooth, par un seul appareil à la fois.");
 if(ra)G.push("Sans console, un micro n'a que volume, grave, aigu et écho. Si ça siffle, tu n'auras que le volume et le placement.");
 return{rows:R,steps:S,ch:C,notes:G,sb:sb,hasRet:hasRet,rap:rap};
}
/* matériel du parc CRM retenu pour la prestation : { id de la fiche : quantité } */
function picks(b){var m={};function add(k,q){if(EQ[k]&&q>0)m[EQ[k]]=(m[EQ[k]]||0)+q;}add(st.tops,2);if(b.sb)add(st.subs,nb());var q=lights();Object.keys(q).forEach(function(k){add(k,q[k]);});return m;}
function loads(b){var L=[],c={};function a(n,q){L.push([n,q||1]);}
 var f=st.console==="flow8",x=st.console==="x32";
 if(f){a("Flow 8 et son alimentation USB");a("Téléphone chargé avec l'appli Flow Mix");}
 if(x){a("X32 Rack");a("Routeur Wi-Fi");a("Tablette chargée avec l'appli");if(st.type==="groupe"&&st.s16==="oui")a("Boîtier S16");}
 if(st.type==="dj"){a(djn());a("Ordinateur et son chargeur");}
 a(TOPS[st.tops][0],2);a("Pieds d'enceintes",2);
 if(b.sb){if(PT)a(subName(),nb());else if(st.subs==="mix"){a("Caissons Mackie Thump 15",2);a("Caisson Pioneer 15");}else a(st.subs==="s12"?(nb()===1?"Caisson 12 pouces":"Caissons Alto 12 et dB 12"):"Caisson "+(st.subs==="pio"?"Pioneer 15":"Mackie "+SUBS[st.subs][0].split(",")[0]),nb());}
 if(more()){more().list.forEach(function(e){a(e[0],e[1]);c.XLR=(c.XLR||0)+e[1];});}
 if(st.type==="groupe"){a("Retours de scène",st.retours);a("Micros, pieds et boîtiers de direct",b.ch.length-1);}else a(st.kind==="hf"&&st.type!=="conference"?"Micros HF et récepteurs":st.kind==="serre"&&st.type!=="conference"?"Micros, dont serre-tête":"Micros",st.mics);
 if(st.type==="dj"&&st.live==="oui")a("Retour pour l'artiste");
 if(b.rap)a("Enceintes de rappel et pieds",2);
 b.steps.forEach(function(s){if(s.q)c[s.c]=(c[s.c]||0)+s.q;if(s.x)c.XLR=(c.XLR||0)+1;});
 Object.keys(c).forEach(function(k){a(k==="XLR"?"Câbles XLR, dont 2 de secours":"Câble "+k,c[k]+(k==="XLR"?2:0));});
 var q=lights(),nl=0,nd=0;Object.keys(q).forEach(function(k){if(!q[k])return;a(FX[k][0],q[k]);if(FX[k][2]){nl+=q[k];nd+=q[k];}});if(nd){a("Wolfmix et son alimentation");a("Câbles DMX, dont 2 de secours",nd+2);a("Bouchon DMX 120 ohms");}
 a("Câbles secteur",(more()?more().list.reduce(function(n,e){return n+e[1];},0):0)+2+(b.sb?nb():0)+nl+(b.rap?2:0)+2);a("Multiprises et rallonges",3);a("Micro filaire de secours");if(st.kind!=="main"&&st.type!=="groupe")a("Jeu de piles neuves",2);a("Gaffer, lampe, adaptateurs");if(st.lieu==="dehors")a("Bâches et bonnettes anti-vent");
 return L;}

function seg(l,k,ch){return '<div class="opt"><span id="l-'+k+'">'+l+'</span><div class="seg" role="group" aria-labelledby="l-'+k+'">'+ch.map(function(c){return '<button type="button" data-a="set" data-k="'+k+'" data-v="'+c[0]+'" aria-pressed="'+(String(st[k])===String(c[0]))+'">'+esc(c[1])+'</button>';}).join("")+'</div></div>';}
function vPrep(b){var t=st.type,h="",r=cap(st.tops,st.subs)/st.pers,cl=r>=1?"ok":r>=.7?"warn":"bad";
 h+='<div class="tiles q" role="group" aria-label="Type de prestation">'+Object.keys(TYPES).map(function(k){return '<button type="button" data-a="set" data-k="type" data-v="'+k+'" aria-pressed="'+(t===k)+'">'+TYPES[k][0]+'<small>'+TYPES[k][1]+'</small></button>';}).join("")+'</div>';
 if(DOS&&CFG.prefillNote)h+='<p class="sm muted">'+esc(CFG.prefillNote)+'</p>';
 h+='<div class="two stack"><div class="stack"><div class="box stack">'+seg("Combien de personnes ?","pers",PERS)+seg("Où ?","lieu",[["salle","En salle"],["dehors","Dehors"]]);
 if(t==="dj")h+=seg("Console","console",[["flow8","Flow 8"],["rane","Contrôleur seul"],["x32","X32 Rack"]])+seg("Contrôleur DJ","ctrl",[["rane","Rane Performer"],["autre","Autre contrôleur"]]);
 if(t==="conference")h+=seg("Console","console",[["flow8","Flow 8"],["x32","X32 Rack"]]);
 if(t==="dj"||t==="ceremonie")h+=seg("Micros","mics",[[1,"1"],[2,"2"]])+seg("Micro principal","kind",[["hf","Sans fil"],["main","Filaire"]].concat(t==="ceremonie"?[["serre","Serre-tête"]]:[]));
 if(t==="dj"&&st.console!=="rane")h+=seg("Un artiste en direct ?","live",[["non","Non"],["oui","Oui"]]);
 if(t==="ceremonie")h+=seg("Musique depuis le téléphone","musique",[["bt","Bluetooth"],["cable","Câble"]]);
 if(t==="conference")h+=seg("Micros d'orateurs","mics",(st.console==="flow8"?[2,4]:[2,4,6,8]).map(function(n){return[n,n];}));
 if(t==="groupe"){h+=seg("Boîtier de scène S16","s16",[["oui","Avec"],["non","Sans"]])+seg("Retours de scène","retours",[[1,1],[2,2],[3,3],[4,4]])+'<div class="opt"><span id="l-inst">Qui joue ?</span><div class="seg" role="group" aria-labelledby="l-inst">'+INST.map(function(i){return '<button type="button" data-a="inst" data-v="'+i[0]+'" aria-pressed="'+!!st.inst[i[0]]+'">'+i[1]+'</button>';}).join("")+'</div></div>';}
 h+=seg("Enceintes de rappel","rappels",[["non","Non"],["oui","Oui"]])+'</div>';
 var rec=null;(dance()?CANDS:Object.keys(TOPS).filter(function(k){return!PT||STOCK[k]>=2;}).sort(function(a,b){return TOPS[a][1]-TOPS[b][1];}).map(function(k){return[k,"none",0];})).some(function(c){if(cap(c[0],c[1],c[2])>=st.pers){rec=c;return true;}});
 var big=Object.keys(TOPS).sort(function(a,b){return TOPS[b][1]-TOPS[a][1];})[0];
 function nm(c){return TOPS[c[0]][0]+(c[2]===3?" et les 3 caissons 15 pouces":c[2]&&dance()?" et "+c[2]+" caisson"+(c[2]>1?"s ":" ")+(c[1]==="s12"?"12 pouces":SUBS[c[1]][0]):"");}
 function vd(x){return x>=1?["ok","À l'aise"]:x>=.7?["warn","Juste"]:["bad","Trop petit"];}
 if(!rec&&more()&&r>=1)rec=[st.tops,st.subs,nb()],rec.more=1;
 var on=rec&&rec[0]===st.tops&&(!dance()||(rec[1]===st.subs&&(rec[2]===nb())));
 h+='<div class="box stack"><h2>Mon conseil</h2><p>'+(rec?"Pour ce public, le plus léger qui tient : <b>"+esc(nm(rec))+(rec.more?", avec "+more().list.map(function(e){return e[1]+" × "+esc(e[0]);}).join(", "):"")+"</b>.":"Aucune de tes configurations ne couvre ce public à elle seule. Prends les "+esc(TOPS[big][0])+(dance()?" avec le maximum de caissons, loue du renfort en grave":"")+" et ajoute des rappels.")+'</p>'+(on?'<p class="ok">C\'est ce que tu as choisi.</p>':'<button type="button" class="alt" data-a="best" data-v="'+(rec||[big,PT?(Object.keys(SUBS).filter(function(k){return k!=="none";}).sort(function(a,b){return SUBS[b][1]-SUBS[a][1];})[0]||"none"):dance()?"mix":"none",PT?2:0]).join(",")+'">Prendre cette configuration</button>')+'</div>';
 h+='<div class="box stack">'+seg("Têtes","tops",Object.keys(TOPS).map(function(k){return[k,TOPS[k][0]+(PT&&STOCK[k]<2?" ("+STOCK[k]+" dispo)":"")];}));if(dance())h+=seg("Caissons","subs",Object.keys(SUBS).map(function(k){return[k,SUBS[k][0]+(PT&&k!=="none"?" ("+STOCK[k]+")":"")];}));
 if(PT&&STOCK[st.tops]<2)h+='<p class="warn">Il n\'y a que '+STOCK[st.tops]+' '+esc(TOPS[st.tops][0])+' disponible au parc (les unités en réparation sont déduites).</p>';
 var duo=dance()&&(PT?st.subs!=="none"&&maxSub()>=2:["s12","t15","t18"].indexOf(st.subs)>=0);
 if(duo){var c1=cap(st.tops,st.subs,1)/st.pers,c2=cap(st.tops,st.subs,2)/st.pers;
  h+='<div class="opt"><span id="l-nsub">Un ou deux caissons ?</span><div class="duel" role="group" aria-labelledby="l-nsub">'+[[1,c1],[2,c2]].map(function(o){var v=vd(o[1]);return '<button type="button" data-a="set" data-k="nsub" data-v="'+o[0]+'" aria-pressed="'+(nb()===o[0])+'"><b>'+(o[0]===1?"1 caisson":"2 caissons")+'</b><strong class="'+v[0]+'">'+v[1]+'</strong><span class="sm muted">jusqu\'à '+Math.floor(o[1]*st.pers/10+.01)*10+' pers. environ</span></button>';}).join("")+'</div></div><p>'+(c1>=1?"Un seul suffit ici. Le deuxième donne de la réserve si la soirée monte.":c2>=1?"Prends les deux : un seul forcerait toute la soirée.":TOPS[st.tops][1]<=SUBS[st.subs][1]*(PT?2:1)?"Ce sont les têtes qui limitent : passe au modèle au-dessus.":"Même à deux, c'est court : ajoute un caisson ou loue du renfort.")+'</p>';}
 if(dance()&&nb())h+='<p><b>Où les poser.</b> '+place()+'</p>';
 if(!PT&&st.tops==="srm")h+='<p class="sm muted">Le parc compte 3 SRM 12. Laisse de côté celle à réparer.</p>';if(!PT&&st.tops==="trouper")h+='<p class="sm muted">Sur batterie : pratique pour une cérémonie sans prise.</p>';
 h+='<div class="stack" style="gap:8px"><p class="verdict '+cl+'">'+(r>=1?"Ça passe à l'aise":r>=.7?"Ça passe, mais juste":"Trop petit pour ce public")+'</p><div class="gauge" aria-hidden="true"><i style="width:'+Math.min(100,r*70)+'%;background:var(--'+cl+')"></i></div><p class="sm muted">Repère d\'après les fiches, pas une mesure.</p></div></div></div>';
 var L=loads(b),n=L.filter(function(l){return st.load[l[0]];}).length,pk=picks(b),np=Object.keys(pk).length;
 h+='<div class="stack"><div class="box ticks"><div class="head"><h2>À charger</h2><span class="muted" role="status">'+n+" sur "+L.length+'</span></div>'+L.map(function(l){return '<label><input type="checkbox" data-load="'+esc(l[0])+'"'+(st.load[l[0]]?" checked":"")+'><span>'+esc(l[0])+'</span><b>'+(l[1]>1?"× "+l[1]:"")+'</b></label>';}).join("")+'<p class="sm muted" style="padding-top:10px">'+(PT||PL?"Enceintes, caissons et lumières repris du parc matériel du CRM.":"Parc par défaut : renseignez les fiches techniques du matériel dans le CRM pour qu'il suive votre stock.")+'</p></div>';
 if(DOS&&CFG.reserveUrl&&np)h+='<div class="box stack"><h3>Réserver sur la prestation</h3><p class="sm">Enceintes, caissons et lumières choisis ici ('+np+' fiche'+(np>1?"s":"")+' du parc) sont ajoutés au matériel de la prestation. Le reste de sa liste n\'est pas touché.</p><button type="button" class="alt" data-a="reserve">Réserver ce matériel</button><p id="resmsg" class="sm" role="status"></p></div>';
 h+='<button type="button" class="go" data-a="tab" data-v="brancher">Passer au branchement</button><button type="button" class="alt" data-a="reset">Nouvelle installation : tout décocher</button></div></div>';
 $("v-preparer").innerHTML=h;}

function plan(b,cur){var H=94,h=b.rows.length*H-36,P={},s="",ed="",dots="";
 b.rows.forEach(function(r,y){var n=r.length,w=Math.min(108,(360-6*(n-1))/n),g=n>1?(360-n*w)/(n-1):0;r.forEach(function(o,i){P[o[0]]={x:n===1?180-w/2:i*(w+g),y:y*H+4,w:w,t:o[1].split("\n"),c:o[0]==="con"||o[0]==="s16",r:y};});});
 b.steps.forEach(function(q,i){q.e.forEach(function(e){var A=P[e[0]],B=P[e[1]],d,mx,my;if(!A||!B)return;var ax=A.x+A.w/2,bx=B.x+B.w/2,ay=A.y+48,by=B.y,cl=q.id===cur?"cur":st.plug[q.id]?"done":"";
  if(A.r===B.r){if(A.x<B.x){var z=A;A=B;B=z;}d="M"+(A.x)+" "+(A.y+24)+"L"+(B.x+B.w)+" "+(B.y+24);mx=(A.x+B.x+B.w)/2;my=A.y+24;}
  else{var m=(ay+by)/2;d="M"+ax+" "+ay+"C"+ax+" "+m+" "+bx+" "+m+" "+bx+" "+by;mx=ax+(bx-ax)*.32;my=ay+(by-ay)*.38;}
  ed+='<path class="e '+cl+'" d="'+d+'" stroke="var(--c-'+q.k+')"/>';
  dots+='<circle cx="'+mx+'" cy="'+my+'" r="10" fill="var(--c-'+q.k+')"/><text x="'+mx+'" y="'+(my+5)+'" font-size="14" style="fill:var(--surface)">'+(i+1)+'</text>';});});
 var hot={};b.steps.forEach(function(q){if(q.id===cur){q.e.forEach(function(e){hot[e[0]]=hot[e[1]]=1;});if(cur==="pose")["tg","td","sg","sd","s1"].forEach(function(k){hot[k]=1;});}});
 Object.keys(P).forEach(function(k){var p=P[k],l=p.t.length;s+='<rect class="n'+(p.c?" con":"")+(hot[k]?" hot":"")+'" x="'+(p.x+1.5)+'" y="'+p.y+'" width="'+(p.w-3)+'" height="48" rx="6"/>'+p.t.map(function(t,i){return '<text x="'+(p.x+p.w/2)+'" y="'+(p.y+(l>1?21+i*17:30))+'" font-size="'+(p.w<90?(t.length>10?12:13):15)+'">'+esc(t)+'</text>';}).join("");});
 return '<svg class="plan" viewBox="0 0 360 '+h+'" role="img" aria-label="Schéma de câblage. Le détail est dans la liste des étapes.">'+ed+s+dots+'</svg>';}
function vBr(b){var S=b.steps,n=S.filter(function(s){return st.plug[s.id];}).length,all=n===S.length,ix=S.findIndex(function(s){return s.id===st.cur;});
 if(ix<0)ix=S.findIndex(function(s){return!st.plug[s.id];});if(ix<0)ix=S.length-1;var c=S[ix],k=c.k?"var(--c-"+c.k+")":"var(--line)",ks={};S.forEach(function(s){if(s.k)ks[s.k]=1;});
 var h='<div class="two stack"><div class="box stack stick">'+plan(b,all?"":c.id)+'<div class="leg">'+Object.keys(ks).map(function(q){return '<span><i style="background:var(--c-'+q+')"></i>'+KIND[q]+'</span>';}).join("")+'</div></div><div class="stack">';
 h+=all?'<div class="box stack"><h2 class="ok">Tout est branché</h2><p>Fais passer un son de chaque source, puis règle voie par voie.</p><button type="button" class="go" data-a="tab" data-v="regler">Passer aux réglages</button></div>'
 :'<div class="box stack now" style="--k:'+k+'"><p class="muted">Étape '+(ix+1)+" sur "+S.length+'</p><h2>'+esc(c.t)+'</h2>'+(c.c?'<span class="cable">'+esc(c.c)+(c.q>1?" × "+c.q:"")+'</span>':"")+'<p>'+esc(c.d)+'</p><div class="duo"><button type="button" class="alt" data-a="prev" data-v="'+ix+'"'+(ix?"":" disabled")+'>Retour</button><button type="button" class="go" data-a="plug" data-v="'+c.id+'">C\'est fait</button></div></div>';
 h+=(more()?["En plus dans le plan : "+more().list.map(function(e){return e[1]+" × "+e[0];}).join(", ")+". Branche en XLR à la suite, depuis la sortie THRU ou LINK d'un caisson."]:[]).concat(b.notes).map(function(g){return '<p class="box sm">'+esc(g)+'</p>';}).join("");
 h+='<div class="box steps"><div class="head"><h3>Toutes les étapes</h3><span class="muted">'+n+" sur "+S.length+'</span></div>'+S.map(function(s,i){return '<button type="button" data-a="goto" data-v="'+s.id+'" class="'+(st.plug[s.id]?"done":"")+'"'+(!all&&i===ix?' aria-current="step"':"")+' style="--k:'+(s.k?"var(--c-"+s.k+")":"var(--line)")+'"><span class="num">'+(st.plug[s.id]?"✓":i+1)+'</span>'+esc(s.t)+'</button>';}).join("")+'</div></div></div>';
 $("v-brancher").innerHTML=h;}

function eqsvg(x){var W=340,lo=Math.log2(30),hi=Math.log2(16000),X=function(f){return(Math.log2(f)-lo)/(hi-lo)*W;},Y=function(d){return 62-d*8;},p="",i,s="";
 for(i=0;i<=W;i+=3){var f=Math.pow(2,lo+i/W*(hi-lo)),d=0;x.b.forEach(function(q){d+=q[1]*Math.exp(-Math.pow(Math.log2(f/q[0])/q[2],2));});if(x.h)d-=10*Math.log10(1+Math.pow(x.h/f,4));p+=(i?"L":"M")+i+" "+Math.min(118,Y(d)).toFixed(1);}
 [[30,120,"Grave"],[120,600,"Corps"],[600,2500,"Milieu"],[2500,7000,"Clarté"],[7000,16000,"Brillant"]].forEach(function(z,j){var a=X(z[0]),c=X(z[1]);if(j)s+='<path d="M'+a+' 6V122" stroke="var(--line)"/>';s+='<text x="'+(a+c)/2+'" y="141">'+z[2]+'</text>';});
 s+='<path d="M0 62H340" stroke="var(--line)" stroke-dasharray="4 4"/><path d="'+p+'" fill="none" stroke="var(--c-micro)" stroke-width="4" stroke-linejoin="round"/>';
 x.b.forEach(function(q){s+='<circle cx="'+X(q[0])+'" cy="'+Y(q[1])+'" r="7" fill="var(--c-micro)"/>';if(!st.simple)s+='<text x="'+Math.min(312,Math.max(28,X(q[0])))+'" y="'+(q[1]<0?Y(q[1])+23:Y(q[1])-13)+'" style="fill:var(--ink)">'+hz(q[0])+" "+(q[1]>0?"+":"−")+String(Math.abs(q[1])).replace(".",",")+'</text>';});
 return '<svg class="eq" viewBox="0 0 340 150" role="img" aria-label="Courbe d\'égaliseur de départ">'+s+'</svg>';}
function hz(f){return f>=1000?String(Math.round(f/100)/10).replace(".",",")+" kHz":Math.round(f)+" Hz";}
function vReg(b){var C=b.ch;if(st.ch>=C.length)st.ch=0;var c=C[st.ch],x=SRC[c.k],ra=st.console==="rane",f=st.console==="flow8",key=c.n+c.name,n=C.filter(function(q){return st.tuned[q.n+q.name];}).length,i=0;
 function row(t,big,how,more){i++;return '<div class="row"><span class="num">'+i+'</span><div><p class="muted">'+t+'</p><p class="big">'+big+'</p>'+(how?'<p>'+how+'</p>':"")+(more||"")+'</div></div>';}
 var h='<div class="two stack"><div class="stack stick"><div class="strips" role="group" aria-label="Voies">'+C.map(function(q,j){return '<button type="button" class="tape" data-a="ch" data-v="'+j+'" aria-pressed="'+(j===st.ch)+'"><small>'+q.n+'</small>'+esc(q.name)+(st.tuned[q.n+q.name]?' ✓<span hidden>réglé</span>':"")+'</button>';}).join("")+'</div>'+seg("Affichage","simple",[[true,"Simple"],[false,"Avec les chiffres"]])+'</div>';
 h+='<div class="box"><div class="head"><h2>'+esc(c.name)+'</h2><span class="muted">'+esc(c.i)+'</span></div>';
 h+=row("Volume d'entrée (gain)","Dans le vert, jamais rouge",c.k==="musique"&&!ra?"Volume normal de soirée, gain presque au minimum.":ra&&c.k==="musique"?"Vu-mètre au sommet du vert.":"Fais parler ou chanter aussi fort que pendant la soirée."+(f?" Sur la Flow 8, EZ-GAIN le fait tout seul.":""),'<div class="meter" aria-hidden="true"><span><i style="background:var(--line)"></i>trop bas</span><span><i style="background:var(--ok)"></i>'+(st.simple?"moyenne":"−18 dB")+'</span><span><i style="background:var(--act)"></i>'+(st.simple?"pics":"−6 dB")+'</span><span><i style="background:var(--bad)"></i>non</span></div>');
 if(ra&&c.k!=="musique"){h+=row("Bouton grave (LOW)","Baisse d'un quart de tour","Enlève les « ploc » et la résonance.");h+=row("Bouton aigu (HI)","Au milieu","Monte un peu si on comprend mal.");h+=row("Écho","Coupé","");}
 else{h+=row("Coupe-bas",x.h?(st.simple?"Allumé":x.h+" Hz"):"Éteint",x.h?"Enlève les bruits de main et une partie du larsen."+(st.simple?" Repère : "+x.h+" Hz.":""):"On garde tout le grave.");
  h+=row("Égaliseur",x.b.length?(st.simple?"Forme la courbe":x.b.map(function(q){return hz(q[0]);}).join(", ")):"À plat",esc(x.s),x.b.length||x.h?eqsvg(x):"");
  h+=row("Compresseur",x.c?(st.simple?"Un peu":esc(x.c)+", "+esc(x.r)):"Éteint",x.c?"Les passages forts sont retenus de "+esc(x.r)+", et rien quand on parle doucement.":"");}
 h+=row("Pour finir",ra&&c.k!=="musique"?"Monte doucement":"Fader vers 0",esc(x.f));
 h+='<div style="padding-top:14px"><button type="button" class="go" data-a="tuned" data-v="'+esc(key)+'">'+(st.tuned[key]?"Voie suivante":"Voie réglée, suivante")+'</button><p class="muted sm" style="text-align:center;padding-top:8px" role="status">'+n+" sur "+C.length+' réglées. Points de départ, ajuste à l\'oreille.</p></div></div></div>';
 $("v-regler").innerHTML=h;}

function lplan(q){var s='<rect x="4" y="4" width="352" height="262" rx="8" class="n con"/><ellipse cx="180" cy="170" rx="92" ry="56" fill="none" stroke="var(--line)" stroke-width="2" stroke-dasharray="6 6"/><text x="180" y="175" font-size="15">'+(st.type==="dj"?"Piste":"Public")+'</text><rect x="128" y="52" width="104" height="36" rx="6" class="n hot"/><text x="180" y="75" font-size="15">'+(st.type==="dj"?"Régie DJ":st.type==="groupe"?"Scène":"Orateur")+'</text>';
 var ly=0,wa=0,pa=0,pix=0,fum=0,heavy=0,i,x,PP=[[16,120],[344,120],[16,175],[344,175],[16,230],[344,230],[60,254],[300,254],[110,254],[250,254],[155,254],[205,254],[16,65],[344,65],[60,16],[300,16],[95,16],[265,16]];
 Object.keys(q).forEach(function(k){var r=FX[k][4],n=q[k]*(FX[k][5]||1);if(r==="lyre")ly+=n;if(r==="wash")wa+=n;if(r==="par")pa+=n;if(r==="pix")pix+=n;if(r==="fum"){if(HEAVY.test(FX[k][0]))heavy+=n;else fum+=n;}});
 for(i=0;i<Math.min(18,pa);i++)s+='<circle cx="'+PP[i][0]+'" cy="'+PP[i][1]+'" r="7" fill="var(--c-facade)"/>';
 for(i=0;i<Math.min(ly,10);i++){var nl=Math.min(ly,10);x=nl===1?180:70+i*220/(nl-1);s+='<path d="M'+x+' 38L'+(x+(180-x)*.45-9)+' 118h18z" fill="var(--c-musique)" opacity=".22"/><circle cx="'+x+'" cy="36" r="9" fill="var(--c-musique)"/>';}
 [[52,98],[308,98],[52,226],[308,226]].slice(0,wa).forEach(function(c){s+='<rect x="'+(c[0]-9)+'" y="'+(c[1]-9)+'" width="18" height="18" rx="3" fill="var(--c-micro)"/>';});
 for(i=0;i<Math.min(2,pix);i++)s+='<rect x="'+(i?186:134)+'" y="94" width="40" height="9" rx="3" fill="var(--c-data)"/>';
 if(fum)s+='<rect x="246" y="58" width="22" height="22" rx="4" fill="var(--c-retour)"/>';if(heavy)s+='<rect x="92" y="58" width="22" height="22" rx="4" fill="var(--c-retour)"/>';
 var g=[[pa,"facade","PAR"],[ly,"musique","Lyres"],[wa,"micro","Wash"],[pix,"data","Effets pixel"],[fum+heavy,"retour","Fumée"]].filter(function(z){return z[0];});
 return '<svg class="plan" viewBox="0 0 360 270" role="img" aria-label="Plan de la salle vu de dessus avec les projecteurs">'+s+'</svg><div class="leg">'+g.map(function(z){return '<span><i style="background:var(--c-'+z[1]+')"></i>'+z[2]+'</span>';}).join("")+'</div>';}
function frow(k,q){var f=FX[k],n=q[k]||0;return '<div class="fx"><b>'+esc(f[0])+'</b><span class="sm muted">'+ROLE[f[4]]+", "+f[1]+' au parc</span><div class="step"><button type="button" data-a="lq" data-k="'+k+'" data-v="-1" aria-label="Retirer : '+esc(f[0])+'"'+(n?"":" disabled")+'>−</button><output>'+n+'</output><button type="button" data-a="lq" data-k="'+k+'" data-v="1" aria-label="Ajouter : '+esc(f[0])+'"'+(n<f[1]?"":" disabled")+'>+</button></div></div>';}
function vLum(){var q=lights(),K=Object.keys(FX),sel=K.filter(function(k){return q[k];}),oth=K.filter(function(k){return!q[k];}),w=0,m=MOOD[st.type],c=m[st.mood],L=lvl();
 sel.forEach(function(k){w+=q[k]*FX[k][2]*FX[k][5]*(FX[k][4]==="fum"?1:1.4);});w=Math.round(w/50)*50;var ci=Math.max(1,Math.ceil(w/2500));
 var mv=st.type==="ceremonie"||st.type==="conference",h='<div class="two stack"><div class="stack"><div class="box stack"><h2>Mon plan lumière</h2><div class="opt"><span id="l-lvl">Quelle ampleur ?</span><div class="seg" role="group" aria-labelledby="l-lvl">'+["Aucune","Légère","Normale","Grand show"].map(function(x,i){return '<button type="button" data-a="set" data-k="lvl" data-v="'+i+'" aria-pressed="'+(!st.lq&&L===i)+'">'+(mv&&i===3?"Complète":x)+'</button>';}).join("")+'</div></div>'+(st.type==="dj"?seg("Ouverture de bal sur un nuage ?","nuage",[["non","Non"],["oui","Oui"]]):"");
 h+='<p>'+(st.lq?"Plan modifié à la main. Choisis une ampleur pour revenir au conseil.":!L?"Pas de lumière sur cette prestation.":mv?"De la couleur fixe, aucun mouvement : on regarde celui qui parle.":L===1?"Peu de matériel, vite monté. Les PAR font déjà l'ambiance.":L===2?"Des murs colorés, une piste baignée, deux lyres pour le mouvement.":"Pour une grande salle ou une scène. Compte une bonne heure de montage.")+'</p>'+(sel.length?lplan(q):"")+'</div>';
 h+='<div class="box"><h2>Projecteurs</h2>'+(K.length?"":'<p class="muted">Aucun projecteur au parc.</p>')+sel.map(function(k){return frow(k,q);}).join("")+(oth.length?'<details'+(st.lopen?" open":"")+' id="lopen"><summary>Ajouter autre chose</summary>'+oth.map(function(k){return frow(k,q);}).join("")+'</details>':"")+'</div>';
 h+='</div><div class="stack">';
 h+='<div class="box stack"><h2>Ambiances</h2><div class="moods" role="group" aria-label="Moments">'+m.map(function(x,i){return '<button type="button" data-a="set" data-k="mood" data-v="'+i+'" aria-pressed="'+(i===st.mood)+'"><span class="sw">'+x[1].map(function(z){return '<i style="background:'+z+'"></i>';}).join("")+'</span><span>'+esc(x[0])+'</span></button>';}).join("")+'</div><h3>'+esc(c[0])+'</h3><dl class="who" style="margin:0"><dt>Lyres</dt><dd>'+esc(c[2])+'</dd><dt>Wash</dt><dd>'+esc(c[3])+'</dd><dt>PAR</dt><dd>'+esc(c[4])+'</dd></dl></div>';
 if(sel.length){var fm=sel.some(function(k){return FX[k][4]==="fum";});h+='<div class="box stack"><h2>Montage</h2><ul class="stack" style="gap:10px"><li><b>Courant.</b> '+(w?"Environ "+w.toLocaleString("fr-FR")+" W, donc "+(ci===1?"une prise dédiée":ci+" prises sur des disjoncteurs différents")+". Jamais sur la même ligne que le son.":"Rien à brancher : charge les batteries la veille.")+'</li>'+(w?'<li><b>DMX.</b> Wolfmix, premier appareil, puis de l\'un à l\'autre. Bouchon sur le dernier. Pas de câble en Y.</li><li><b>Lyres.</b> Élingue de sécurité sur tout ce qui est en hauteur. Faisceaux au-dessus des têtes, jamais fixes dans les yeux.</li>':"")+(fm?'<li class="warn"><b>Fumée.</b> Demande au lieu si la détection incendie le permet, avant le jour J.</li>':"")+(st.lieu==="dehors"?'<li class="warn"><b>Dehors.</b> Tout sous abri. Le brouillard ne tient pas au vent, et les effets ne se voient qu\'à la nuit.</li>':"")+'</ul></div>';
 var ad=1,X=["E","F","G"],first=true;
 h+='<div class="box"><h2>Adresses DMX</h2><p class="muted">Entre le nombre de canaux affiché sur l\'appareil. L\'outil calcule les adresses à la suite.</p>'+sel.map(function(k){var f=FX[k],n=q[k]*f[5],cc=st.dmx[k]!=null?st.dmx[k]:f[3],g=f[4]==="wash"?"B":f[4]==="par"?"C":f[4]==="fum"?"D":f[4]==="pix"?"H":first?(first=false,"A"):X.shift()||"G",l=[],i;if(cc)for(i=0;i<n;i++){l.push(ad);ad+=cc;}
  return '<div class="adr"><label for="x-'+k+'"><b>'+esc(f[0])+'</b><br><span class="sm muted">Groupe '+g+" du Wolfmix, "+n+(n>1?" appareils":" appareil")+'</span></label><span class="unit"><input type="number" id="x-'+k+'" data-x="'+k+'" inputmode="numeric" min="0" max="64" value="'+(cc||"")+'" placeholder="0"> can.</span><p>'+(l.length?l.join(", "):'<span class="muted">À renseigner</span>')+'</p></div>';}).join("")+(ad>513?'<p class="warn" role="status">Plus de 512 canaux : passe une partie sur la deuxième sortie du Wolfmix.</p>':'<p class="sm muted" style="padding-top:10px">'+(ad-1)+' canaux sur 512.</p>')+'</div>';}
 $("v-lumiere").innerHTML=h+'</div></div>';}

function vSos(){var h;if(!sos){h='<h2>Qu\'est-ce qui se passe ?</h2><div class="panic">'+Object.keys(SOS).map(function(k){return '<button type="button" data-a="sos" data-v="'+k+'">'+esc(SOS[k][0])+'</button>';}).join("")+'</div>';}
 else{var L=SOS[sos[0]][1],i=sos[1],l=L[i];h='<div class="box stack fix"><div class="stack"><p class="muted">'+esc(SOS[sos[0]][0])+", essai "+(i+1)+" sur "+L.length+'</p><h2 tabindex="-1" id="fixh">'+esc(l[0])+'</h2><p>'+esc(l[1]||"")+'</p>'+(l[2]||/note|siffle/i.test(l[0])&&sos[0]==="siffle"?'<button type="button" class="alt" data-a="tab" data-v="outils">Trouver la note qui siffle</button>':"")+'</div><div class="stack"><button type="button" class="go" data-a="sosok">C\'est réglé</button>'+(i<L.length-1?'<button type="button" class="alt" data-a="sosnext">Toujours pareil</button>':'<p>Tu as tout essayé : change l\'appareil en cause et continue la soirée.</p>')+'<button type="button" class="alt" data-a="sosback">'+(i?"Essai précédent":"Autre problème")+'</button></div></div>';}
 $("v-sos").innerHTML=h;}

function vDl(){var D=st.delay;$("dl").innerHTML=D.d.map(function(v,i){return '<div class="dl"><label for="r'+i+'">Rappel '+(i+1)+'</label><span class="unit"><input type="number" id="r'+i+'" data-d="'+i+'" min="0" step="0.1" inputmode="decimal" value="'+(v||"")+'" placeholder="0"> m</span><output class="ms" for="r'+i+'" id="o'+i+'"></output></div>';}).join("");
 ["temp","marge","lat"].forEach(function(k){$("d-"+k).value=D[k];});$("addrap").hidden=D.d.length>3;calc();}
function calc(){var D=st.delay,c=331.3+.606*D.temp,m=0;D.d.forEach(function(v,i){var t=v>0?Math.max(0,v/c*1000+D.marge-D.lat):0;m=Math.max(m,t);$("o"+i).innerHTML=v>0?Math.round(t)+" <small>ms</small>":"–";});
 $("dlinfo").textContent=(st.console==="x32"?"À régler sur la sortie du X32 qui alimente les rappels.":st.console==="flow8"?"À régler sur MON 2 de la Flow 8 : bouton MENU, puis Output.":"Il faut une console : le contrôleur seul ne retarde pas une sortie.")+" Marge de "+D.marge+" ms comprise.";
 $("dlwarn").textContent=m>340&&st.console!=="x32"?"Au-delà de 340 ms, la Flow 8 ne suit plus. Vérifie la distance ou prends le X32.":m>500?"Plus de 500 ms : vérifie la distance.":"";}

var ac,node=null,kind="",osc;
function fq(){return 100*Math.pow(100,$("fq").value/1000);}
function showHz(){var f=fq(),r=f<1000?Math.round(f/5)*5:Math.round(f/50)*50;$("hz").textContent=r;$("hzdo").textContent="Sur la voie du micro, baisse de 3 à 6 dB à "+hz(r)+", bande étroite.";$("fq").setAttribute("aria-valuetext",r+" hertz");if(osc)osc.frequency.setTargetAtTime(f,ac.currentTime,.02);}
function stop(){if(node){try{node.g.gain.setTargetAtTime(0,ac.currentTime,.02);node.s.stop(ac.currentTime+.15);}catch(e){}}node=null;osc=null;kind="";btn();}
function btn(){["sinus","gauche","droite","rose"].forEach(function(k){$("s-"+k).setAttribute("aria-pressed",k===kind);});$("s-sinus").textContent=kind==="sinus"?"Arrêter":"Écouter";}
function play(k){if(kind===k){stop();return;}stop();try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume();var g=ac.createGain(),s;g.gain.value=0;
 if(k==="sinus"){s=osc=ac.createOscillator();s.frequency.value=fq();s.connect(g);g.connect(ac.destination);}
 else{var N=ac.sampleRate*4,bf=ac.createBuffer(2,N,ac.sampleRate),L=bf.getChannelData(0),Rr=bf.getChannelData(1),b0=0,b1=0,b2=0;for(var i=0;i<N;i++){var w=Math.random()*2-1;b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;var v=(b0+b1+b2+w*.1848)*.12;L[i]=k==="droite"?0:v;Rr[i]=k==="gauche"?0:v;}s=ac.createBufferSource();s.buffer=bf;s.loop=true;s.connect(g);g.connect(ac.destination);}
 g.gain.setTargetAtTime(k==="sinus"?.12:.5,ac.currentTime,.08);s.start();node={g:g,s:s};kind=k;btn();}catch(e){$("sonmsg").textContent="Ce navigateur bloque le son. Ouvre l'outil dans Safari ou Chrome.";}}

function reserve(){var m=picks(build()),e=$("resmsg"),bt=document.querySelector('[data-a="reserve"]');if(bt)bt.disabled=true;if(e)e.textContent="Réservation…";
 fetch(CFG.reserveUrl,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({items:m})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.status);return j;});})
 .then(function(j){if(e)e.innerHTML='<span class="ok">✓ '+esc(j.message)+'</span>'+(CFG.prepUrl?' <a href="'+CFG.prepUrl+'">Ouvrir la liste de préparation</a>':"");})
 .catch(function(x){if(e)e.innerHTML='<span class="bad">'+esc(x.message||"Réservation impossible")+'</span>';}).then(function(){if(bt)bt.disabled=false;});}

var TABS=["preparer","brancher","regler","lumiere","sos","outils"];
var T="preparer";
function fromHash(){var h=location.hash.slice(1);if(TYPES[h]){st.type=h;T="preparer";}else if(TABS.indexOf(h)>=0)T=h;}
function render(top){norm();var t=T,b=build();
 TABS.forEach(function(k){$("v-"+k).hidden=k!==t;});document.querySelectorAll("nav a").forEach(function(a){if(a.getAttribute("href")==="#"+t)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 $("resume").textContent=TYPES[st.type][0]+", "+PERS.filter(function(p){return p[0]===st.pers;})[0][1].toLowerCase();
 if(t==="preparer")vPrep(b);if(t==="brancher")vBr(b);if(t==="regler")vReg(b);if(t==="lumiere")vLum();if(t==="sos")vSos();if(t==="outils"){vDl();showHz();}else if(node)stop();
 if(top)window.scrollTo(0,0);}
function go(t){T=t;render(true);try{history.replaceState(null,"","#"+t);}catch(e){}}
function toast(m){$("toastt").textContent=m;$("toast").hidden=false;clearTimeout(tt);tt=setTimeout(function(){$("toast").hidden=true;},7000);}
document.addEventListener("click",function(e){var l=e.target.closest("nav a");if(l){e.preventDefault();go(l.getAttribute("href").slice(1));return;}var x=e.target.closest("[data-a]");if(!x)return;var a=x.dataset.a,v=x.dataset.v,k=x.dataset.k,sel='[data-a="'+a+'"]'+(k?'[data-k="'+k+'"]':"")+(v!=null?'[data-v="'+v.replace(/"/g,'\\"')+'"]':""),b,top=false,dirty=true;
 if(a==="tab"){go(v);return;}
 if(a==="reserve"){reserve();return;}
 if(a==="set"){if(k==="simple"){st.simple=v==="true";try{localStorage.setItem(SIMPLE,st.simple?"1":"0");}catch(er){}}else st[k]=/^-?\d+$/.test(v)?+v:v;
  if(k==="lvl"||k==="nuage")st.lq=null;
  if(k==="type"||k==="pers"||k==="lieu"){st.lq=null;st.lvl=-1;}
  if(k==="type"){st.mood=0;st.cur="";st.ch=0;st.mics=v==="conference"?4:v==="ceremonie"?1:2;if(v==="dj")st.console="flow8";if(v==="ceremonie")st.musique="bt";if(v==="conference")st.musique="cable";if(st.kind==="serre"&&v!=="ceremonie")st.kind="hf";}}
 if(a==="inst"){if(st.inst[v])delete st.inst[v];else st.inst[v]=1;}
 if(a==="best"){v=v.split(",");st.tops=v[0];if(dance())st.subs=v[1];if(+v[2])st.nsub=PT?+v[2]:(+v[2]===1?1:2);}
 if(a==="lq"){st.lq=copy(lights());st.lq[k]=Math.max(0,Math.min(FX[k][1],(st.lq[k]||0)+(+v)));if(!st.lq[k])delete st.lq[k];st.lopen=!!($("lopen")&&$("lopen").open);}
 if(a==="plug"){st.plug[v]=1;st.cur="";b=build().steps;var i=b.findIndex(function(s){return s.id===v;}),n=b.slice(i+1).filter(function(s){return!st.plug[s.id];})[0];if(n)st.cur=n.id;top=window.innerWidth<820?"now":false;}
 if(a==="prev"){st.cur=build().steps[+v-1].id;delete st.plug[st.cur];}
 if(a==="goto"){st.cur=v;delete st.plug[v];top="now";}
 if(a==="ch"){st.ch=+v;}
 if(a==="tuned"){st.tuned[v]=1;b=build().ch;st.ch=(st.ch+1)%b.length;top=true;}
 if(a==="reset"){undo=copy({plug:st.plug,load:st.load,tuned:st.tuned});st.plug={};st.load={};st.tuned={};st.cur="";st.ch=0;toast("Tout est décoché.");}
 if(a==="undo"){if(undo)Object.assign(st,undo);undo=null;$("toast").hidden=true;}
 if(a==="sos"){sos=[v,0];top=true;dirty=false;}if(a==="sosnext"){sos[1]++;top=true;dirty=false;}if(a==="sosback"){if(sos[1])sos[1]--;else sos=null;top=true;dirty=false;}if(a==="sosok"){sos=null;top=true;dirty=false;}
 if(a==="son"){play(v);return;}
 if(a==="note"){var f=Math.log(fq()*Math.pow(2,v/12)/100)/Math.log(100)*1000;$("fq").value=Math.max(0,Math.min(1000,f));showHz();return;}
 if(a==="addrap"){st.delay.d.push(0);save();vDl();$("r"+(st.delay.d.length-1)).focus();return;}
 render(top===true);if(dirty)save();
 if(top==="now"){var w=document.querySelector(".now");if(w)w.scrollIntoView({block:"nearest"});}
 var q=$("fixh")||document.querySelector(sel)||document.querySelector(".now .go,#v-"+T+" .go");if(q)q.focus({preventScroll:true});});
document.addEventListener("change",function(e){var X=e.target.dataset&&e.target.dataset.x;if(X){st.dmx[X]=Math.max(0,Math.min(64,parseInt(e.target.value,10)||0));render();save();var z=$("x-"+X);if(z)z.focus();return;}var l=e.target.dataset&&e.target.dataset.load;if(l==null)return;if(e.target.checked)st.load[l]=1;else delete st.load[l];save();var c=document.querySelectorAll("[data-load]");document.querySelector(".ticks .head span").textContent=[].filter.call(c,function(i){return i.checked;}).length+" sur "+c.length;});
document.addEventListener("input",function(e){if(e.target.id==="fq"){showHz();return;}var d=e.target.dataset&&e.target.dataset.d;if(d==null)return;var v=parseFloat(e.target.value.replace(",","."));if(isNaN(v))v=0;if(/^\d$/.test(d))st.delay.d[+d]=Math.max(0,v);else st.delay[d]=v;save();calc();});
$("theme").addEventListener("click",function(){var r=document.documentElement,c=r.getAttribute("data-theme")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");st.theme=c==="dark"?"light":"dark";r.setAttribute("data-theme",st.theme);try{localStorage.setItem("sono-theme",st.theme);}catch(er){}});
document.addEventListener("visibilitychange",function(){if(document.hidden&&node)stop();if(document.hidden&&DOS&&timer){clearTimeout(timer);push();}});
window.addEventListener("hashchange",function(){var o=T,y=st.type;fromHash();if(T!==o||st.type!==y){render(true);save();}});
load();fromHash();if(st.theme)document.documentElement.setAttribute("data-theme",st.theme);render();
if(DOS)status(CFG.savedAt?"✓ Enregistré":"");
})();
