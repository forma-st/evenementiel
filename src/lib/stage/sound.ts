import type { MixerKind, Use } from "./types";

/** Câblage et réglages de départ, d'après la console, les caissons et le type de prestation. */
export type Cable = "micro" | "musique" | "facade" | "retour" | "data" | "";
export type Step = { id: string; cable: Cable; title: string; text: string; lead?: string; qty?: number; edges: [string, string][] };
export type Channel = { n: string; name: string; src: string; input: string };
export type Wiring = { rows: [string, string][][]; steps: Step[]; channels: Channel[]; notes: string[] };
export const CABLES: Record<Exclude<Cable, "">, { label: string; color: string }> = {
  micro: { label: "Micros", color: "#db2777" }, musique: { label: "Musique", color: "#0284c7" }, facade: { label: "Façade", color: "#ea580c" }, retour: { label: "Retours, rappels", color: "#059669" }, data: { label: "Réseau", color: "#7c3aed" },
};
export const INSTRUMENTS: { id: string; label: string; fam: "voix" | "bat" | "ins"; src?: string; stereo?: boolean }[] = [
  { id: "chant", label: "Chant", fam: "voix" }, { id: "choeur1", label: "Chœur 1", fam: "voix", src: "choeur" }, { id: "choeur2", label: "Chœur 2", fam: "voix", src: "choeur" },
  { id: "gc", label: "Grosse caisse", fam: "bat" }, { id: "cc", label: "Caisse claire", fam: "bat" }, { id: "oh", label: "Ambiance batterie", fam: "bat", stereo: true },
  { id: "basse", label: "Basse", fam: "ins" }, { id: "gelec", label: "Guitare élec", fam: "ins" }, { id: "gacou", label: "Guitare acoustique", fam: "ins" }, { id: "clavier", label: "Clavier", fam: "ins", stereo: true }, { id: "sax", label: "Saxophone", fam: "ins" },
];

/** Réglages de départ : coupe-bas (Hz), égaliseur [Hz, dB, largeur], compresseur, conseils en clair. */
export type Src = { low: number; eq: [number, number, number][]; comp: string; reduc: string; plain: string; fx: string };
export const SOURCES: Record<string, Src> = {
  discours: { low: 120, eq: [[300, -3, 0.8], [3500, 2, 0.9]], comp: "3:1", reduc: "3 à 6 dB", plain: "Creusez un peu les bas-médiums : la voix sonne moins « carton ». Ajoutez de la clarté seulement si on comprend mal.", fx: "Pas d'effet. Micro à deux doigts de la bouche." },
  invite: { low: 150, eq: [[300, -3, 0.8]], comp: "3:1", reduc: "4 à 6 dB", plain: "Les invités parlent trop fort ou trop bas : le compresseur aide.", fx: "Pas d'effet. Gardez la main sur le fader." },
  musique: { low: 0, eq: [], comp: "", reduc: "", plain: "Ne touchez à rien : le morceau est déjà mixé. Corrigez la salle sur la sortie générale.", fx: "Limiteur sur la sortie générale." },
  chant: { low: 100, eq: [[320, -3, 0.8], [4000, 2, 0.9], [10000, 1.5, 1]], comp: "3:1", reduc: "3 à 6 dB", plain: "Creusez un peu les bas-médiums, ajoutez un peu de présence.", fx: "Un peu de réverbération. Coupez-la quand le chanteur parle au public." },
  choeur: { low: 120, eq: [[320, -3, 0.8], [4000, 1, 0.9]], comp: "3:1", reduc: "3 à 6 dB", plain: "Comme le chant, un peu moins de présence.", fx: "Même réverbération, niveau sous le chant." },
  gc: { low: 0, eq: [[70, 3, 0.7], [350, -4, 0.8], [3500, 3, 0.8]], comp: "4:1", reduc: "4 à 6 dB", plain: "Renforcez le bas, creusez le milieu, ajoutez l'attaque.", fx: "Gate pour fermer entre les coups." },
  cc: { low: 100, eq: [[200, 2, 0.7], [5000, 3, 0.8]], comp: "3:1", reduc: "3 à 5 dB", plain: "Un peu de corps en bas, du claquant en haut.", fx: "Réverbération courte possible." },
  oh: { low: 250, eq: [], comp: "", reduc: "", plain: "Laissez à plat.", fx: "Souvent inutile en petite salle." },
  basse: { low: 40, eq: [[250, -3, 0.8], [800, 2, 0.8]], comp: "4:1", reduc: "4 à 8 dB", plain: "Creusez à 250 Hz, remontez à 800 Hz pour distinguer les notes.", fx: "Pas d'effet. Boîtier de direct." },
  gelec: { low: 100, eq: [[3000, -2, 0.8]], comp: "", reduc: "", plain: "Baissez vers 3 kHz seulement si le son est aigre.", fx: "Micro contre la grille, un peu décentré." },
  gacou: { low: 90, eq: [[220, -3, 0.8], [2500, -2, 0.8]], comp: "3:1", reduc: "2 à 4 dB", plain: "Creusez un peu le bas, adoucissez si le capteur est dur.", fx: "Réverbération légère. Boîtier de direct." },
  clavier: { low: 40, eq: [], comp: "", reduc: "", plain: "Laissez à plat.", fx: "Volume du clavier vers 75 %." },
  sax: { low: 120, eq: [[2500, -2, 0.8]], comp: "3:1", reduc: "2 à 4 dB", plain: "Baissez vers 2,5 kHz si le son agresse.", fx: "Réverbération légère." },
};

export function wiring(o: { use: Use; mixer: MixerKind; subs: string[]; mics: number; live: boolean; monitors: number; delays: boolean; inst: string[] }): Wiring {
  const { use, subs } = o;
  const mixer: MixerKind = use === "groupe" ? "x32" : use === "conference" && o.mixer === "deck" ? "flow8" : o.mixer;
  const x = mixer === "x32", ra = mixer === "deck", f = mixer === "flow8";
  const cn = ra ? "Contrôleur" : x ? "X32 Rack" : "Flow 8", mo = ra ? "MASTER" : "MAIN";
  const steps: Step[] = [], channels: Channel[] = [], notes: string[] = [], src: [string, string][] = [], out: [string, string][] = [];
  const step = (id: string, cable: Cable, title: string, text: string, lead?: string, qty?: number, edges: [string, string][] = []) => { steps.push({ id, cable, title, text, lead, qty, edges }); };
  const mic = (n: number) => (x ? `entrée ${n}` : ra ? `entrée MIC ${n}` : n < 3 ? `entrée XLR ${n}` : `entrée ${n} (XLR ou jack)`);
  const N = subs.length, thru = subs.some((s) => /pioneer/i.test(s));
  step("pose", "", "Posez les enceintes", "Devant les micros, jamais derrière. Aigus au-dessus des têtes du public." + (N === 1 ? " Le caisson au sol, contre un mur ou près d'une tête." : N ? " Caissons côte à côte : le grave est plus régulier que séparés." : ""));
  const hp = N === 1 && thru ? "Ce caisson renvoie tout le signal : activez le coupe-bas de la tête si elle en a un." : "Partez de la sortie passe-haut du caisson (HIGH PASS). La tête ne reçoit plus le grave, elle sonne plus propre.";
  if (!N) step("tops", "facade", `${cn} vers les enceintes`, `Sorties ${mo} gauche et droite, une par enceinte.`, "XLR", 2, [["con", "tg"], ["con", "td"]]);
  else if (N === 1) {
    step("subs", "facade", `${cn} vers le caisson`, `Sorties ${mo} gauche et droite vers les deux entrées du même caisson.`, "XLR", 2, [["con", "s1"]]);
    step("tops", "facade", "Caisson vers les deux têtes", `${hp} Une sortie par tête.`, "XLR", 2, [["s1", "tg"], ["s1", "td"]]);
    out.push(["s1", "Caisson"]);
  } else {
    let from = "con";
    if (N > 2) { from = "s1"; step("sub0", "facade", `${cn} vers le premier caisson`, `Sorties ${mo} gauche et droite vers ses deux entrées. Choisissez celui dont les sorties renvoient tout le signal${thru ? " : le Pioneer" : ""}.`, "XLR", 2, [["con", "s1"]]); out.push(["s1", thru ? "Pioneer" : "Caisson 1"]); }
    step("subs", "facade", N > 2 ? "Premier caisson vers les deux autres" : `${cn} vers les caissons`, N > 2 ? "Une sortie vers chaque caisson." : `Sorties ${mo} gauche et droite, une par caisson.`, "XLR", 2, [[from, "sg"], [from, "sd"]]);
    step("tops", "facade", "Caissons vers les têtes", hp, "XLR", 2, [["sg", "tg"], ["sd", "td"]]);
    if (N === 2) out.push(["sg", "Caisson\ngauche"]);
    if (N > 3) notes.push("Le quatrième caisson se branche sur la sortie LINK d'un des trois autres.");
  }
  if (use === "groupe") {
    let n = 0; const cnt = { voix: 0, bat: 0, ins: 0 };
    for (const i of INSTRUMENTS.filter((k) => o.inst.includes(k.id))) { n++; cnt[i.fam] += i.stereo ? 2 : 1; channels.push({ n: i.stereo ? `${n}/${n + 1}` : `${n}`, name: i.label, src: i.src ?? i.id, input: `S16 ${n}${i.stereo ? ` et ${n + 1}` : ""}` }); if (i.stereo) n++; }
    step("s16", "data", "Reliez le S16 au X32", "Port AES50 A vers port AES50 A, enceintes éteintes. Voyant vert : c'est bon. Rouge : X32 en 48 kHz, synchronisation Internal.", "Cat5e blindé", 1, [["s16", "con"]]);
    const fam: ["voix" | "bat" | "ins", string][] = [["voix", "Voix"], ["bat", "Batterie"], ["ins", "Instruments"]];
    for (const [k, l] of fam) if (cnt[k]) { src.push([k, `${l}\n× ${cnt[k]}`]); step(k, "micro", `${l} vers le S16`, "Suivez les numéros de l'onglet Réglages : voie 1 sur l'entrée 1, et ainsi de suite." + (k === "ins" ? " Basse, clavier et guitare acoustique passent par un boîtier de direct." : ""), "XLR", cnt[k], [[k, "s16"]]); }
    src.push(["tel", "Musique\nd'entracte"]);
    channels.push({ n: "17/18", name: "Entracte", src: "musique", input: "X32 local 1 et 2" });
    step("tel", "musique", "Musique d'entracte vers le X32", "Entrées locales 1 et 2 du X32 (voies 17 et 18).", "Mini-jack vers 2 XLR", 1, [["tel", "con"]]);
    if (n > 16) notes.push("Plus de 16 sources sur scène : utilisez aussi les entrées locales du X32.");
    const m = Math.max(1, o.monitors); out.push(["ret", `Retours\n× ${m}`]);
    step("ret", "retour", "Retours de scène", `Sorties 1 à ${m} du S16, dans l'ordre des bus.`, "XLR", m, [["s16", "ret"]]);
  } else {
    const mics = Math.min(use === "conference" ? 8 : 2, Math.max(1, o.mics));
    if (use === "conference") {
      src.push(["m1", `Micros\n1 à ${mics}`]); step("m1", "micro", `Micros vers ${cn}`, `Un micro par entrée, de 1 à ${mics}.${x ? " Activez l'Automix : il baisse seul les micros qui ne parlent pas." : ""}`, "XLR", mics, [["m1", "con"]]);
      for (let i = 1; i <= mics; i++) channels.push({ n: `${i}`, name: `Orateur ${i}`, src: "discours", input: mic(i) });
      if (f && mics > 4) notes.push("La Flow 8 n'accepte que 4 micros : prenez le X32 au-delà.");
    } else {
      const nm = use === "ceremonie" ? "Officiant" : "Micro principal";
      src.push(["m1", nm.replace(" ", "\n")]); step("m1", "micro", `${nm} vers ${cn}`, `Récepteur sur l'${mic(1)}, posé en vue du micro. 48 V coupé.`, "XLR", 1, [["m1", "con"]]);
      channels.push({ n: ra ? "Mic 1" : "1", name: nm, src: "discours", input: mic(1) });
      if (mics > 1) { src.push(["m2", "Micro\ninvités"]); step("m2", "micro", `Micro invités vers ${cn}`, `Sur l'${mic(2)}.`, "XLR", 1, [["m2", "con"]]); channels.push({ n: ra ? "Mic 2" : "2", name: "Invités", src: "invite", input: mic(2) }); }
      notes.push("En 2,4 GHz, un micro sans fil peut couper quand la salle se remplit : gardez un micro filaire à portée de main.");
    }
    if (use === "dj" && o.live && !ra) {
      const [a, b] = x ? [7, 8] : [3, 4];
      src.push(["art", "Artiste"]); step("art", "micro", `Artiste vers ${cn}`, `Voix ou saxophone sur l'${mic(a)}, guitare sur l'${mic(b)}.`, "XLR", 2, [["art", "con"]]);
      channels.push({ n: `${a}`, name: "Artiste", src: "chant", input: mic(a) }, { n: `${b}`, name: "Guitare", src: "gacou", input: mic(b) });
      out.push(["ret", "Retour\nartiste"]); step("ret", "retour", "Retour de l'artiste", f ? "Sortie MON 1 de la Flow 8." : "Sortie du bus 1 du X32.", f ? "Jack vers XLR" : "XLR", 1, [["con", "ret"]]);
    }
    if (use === "dj" && !ra) { src.push(["dj", "Contrôleur\nDJ"]); step("dj", "musique", `Contrôleur DJ vers ${cn}`, f ? "Sorties master vers les entrées 5 et 6. Vu-mètre du contrôleur jamais dans le rouge." : "Sorties master vers les entrées 3 et 4, liées en stéréo.", f ? "XLR vers jack" : "XLR", 2, [["dj", "con"]]); channels.push({ n: f ? "5/6" : "3/4", name: "DJ", src: "musique", input: f ? "jacks 5 et 6" : "entrées 3 et 4" }); }
    if (ra) channels.push({ n: "Decks", name: "DJ", src: "musique", input: "interne" });
    if (!ra) {
      const bt = f && use !== "conference", nn = bt ? "BT" : f ? "5/6" : use === "dj" ? "5/6" : "9/10", pc = use === "conference";
      src.push(["tel", pc ? "Ordi" : use === "dj" ? "Secours\ntéléphone" : "Musique\ntéléphone"]);
      step("tel", "musique", `${pc ? "Ordinateur" : "Téléphone"}${use === "dj" ? " de secours" : ""} vers ${cn}`, bt ? "En Bluetooth. Mode avion d'abord, puis réactivez le Bluetooth : pas de sonnerie dans les enceintes." : `Sur les entrées ${nn.replace("/", " et ")}.`, bt ? undefined : f ? "Mini-jack vers 2 jacks" : "Mini-jack vers 2 XLR", bt ? undefined : 1, [["tel", "con"]]);
      channels.push({ n: nn, name: use === "dj" ? "Secours" : pc ? "Son ordi" : "Musique", src: "musique", input: bt ? "Bluetooth" : `entrées ${nn.replace("/", " et ")}` });
    }
  }
  if (o.delays && !ra) { out.push(["rap", "Rappels"]); step("rap", "retour", "Enceintes de rappel", `${f ? "Sortie MON 2 de la Flow 8" : "Une sortie libre du X32"} vers le premier rappel, puis d'un rappel à l'autre. Le retard est calculé dans Dépannage et outils.`, f ? "Jack vers XLR" : "XLR", 1, [["con", "rap"]]); }
  if (o.delays && ra) notes.push("Sans console, impossible de retarder les rappels : prenez la Flow 8.");
  if (x) step("wifi", "data", "Routeur Wi-Fi sur le X32", "Port Ethernet du X32 vers un port LAN du routeur. Connectez la tablette avant de vous éloigner.", "Ethernet", 1, [["wifi", "con"]]);
  step("on", "", "Allumez dans l'ordre", "Volumes à zéro. Sources, puis console, puis enceintes en dernier. Pour éteindre : enceintes en premier.");
  if (N === 2) out.push(["sd", "Caisson\ndroit"]);
  if (!N) { out.unshift(["tg", "Enceinte\ngauche"]); out.push(["td", "Enceinte\ndroite"]); }
  if (f) notes.push("La Flow 8 se pilote en Bluetooth, par un seul appareil à la fois : restez à moins d'une dizaine de mètres.");
  if (ra) notes.push("Sans console, un micro n'a que volume, grave, aigu et écho. En cas de larsen, il ne reste que le volume et le placement.");
  const rows: [string, string][][] = [src];
  if (use === "groupe") rows.push([["s16", "Boîtier S16"]]);
  rows.push(x ? (use === "groupe" ? [["wifi", "Routeur"], ["con", cn]] : [["con", cn], ["wifi", "Routeur"]]) : [["con", cn]]);
  rows.push(out);
  if (N > 2) rows.push([["sg", "Caisson\ngauche"], ["sd", "Caisson\ndroit"]]);
  if (N) rows.push([["tg", "Tête\ngauche"], ["td", "Tête\ndroite"]]);
  return { rows, steps, channels, notes };
}

export const SOS: { id: string; label: string; tries: [string, string][] }[] = [
  { id: "siffle", label: "Ça siffle", tries: [["Baissez le micro", "Tout de suite, au fader. Le sifflement s'arrête."], ["Rapprochez le micro de la bouche", "À deux doigts, sans tenir la grille."], ["Éloignez-le des enceintes", "Celui qui parle passe derrière la façade, pas devant."], ["Coupez les autres micros", "Chaque micro ouvert inutile aggrave."], ["Coupez la fréquence", "Sur la voie du micro, baissez de 3 à 6 dB là où ça siffle, en bande étroite."]] },
  { id: "muet", label: "Plus de son", tries: [["Regardez le volume général", "Master monté ? Coupure (mute) enlevée ?"], ["Regardez les enceintes", "Voyant allumé ? Sinon : prise, multiprise, disjoncteur."], ["Regardez la voie", "Le niveau bouge à l'écran ? Alors le problème est après la console."], ["Changez le câble de façade", "Prenez un XLR de secours."], ["Passez par le secours", "Contrôleur ou téléphone branché directement sur l'enceinte."]] },
  { id: "coupe", label: "Le micro coupe", tries: [["Prenez le micro filaire", "Le discours d'abord, le dépannage après."], ["Changez la pile", "Même si le voyant est vert."], ["Rapprochez le récepteur", "En hauteur, en vue du micro, loin du routeur et du DMX sans fil."], ["Changez de canal", "Micro éteint, cherchez une fréquence libre, puis resynchronisez."]] },
  { id: "ronfle", label: "Ça ronfle", tries: [["Trouvez la voie", "Baissez les faders un par un. Le bruit part avec la coupable."], ["Débranchez le chargeur de l'ordi", "Si ça s'arrête, c'est lui."], ["Boîtier de direct", "Sur cette source, bouton GROUND LIFT enclenché."], ["Même prise pour tout le son", "Et l'éclairage sur une autre. Ne coupez jamais la terre."]] },
  { id: "sature", label: "Ça grésille", tries: [["Regardez le contrôleur", "Dans le rouge ? Baissez son master."], ["Regardez l'entrée", "Voyant CLIP ? Baissez le gain, pas le fader."], ["Regardez l'enceinte", "Voyant LIMIT fixe ? Baissez le volume général."], ["Changez le câble", "Un XLR abîmé crache."]] },
  { id: "voix", label: "Voix pas claire", tries: [["Rapprochez le micro", "C'est le premier remède, avant tout réglage."], ["Baissez la musique", "De moitié pendant qu'on parle."], ["Allumez le coupe-bas", "Vers 120 Hz."], ["Creusez autour de 300 Hz", "De 3 dB. Si la voix pique, baissez plutôt vers 3 kHz."]] },
  { id: "lum", label: "Lumière folle", tries: [["Coupez tout avec BLACKOUT", "Sur le Wolfmix. Ça vous laisse le temps de chercher."], ["Regardez le premier appareil muet", "Le câble juste avant lui est le premier suspect. Changez-le."], ["Vérifiez l'adresse et le mode", "Sur l'écran de l'appareil, comparez avec la fiche Wolfmix du plan."], ["Bouchon sur le dernier appareil", "Sans lui, les lyres peuvent trembler."], ["Débranchez l'appareil en cause", "Reliez celui d'avant à celui d'après et continuez."]] },
  { id: "appli", label: "Appli perdue", tries: [["Rapprochez-vous de la console", "Le son continue, rien n'est perdu."], ["Vérifiez la connexion", "Flow 8 : Bluetooth, un seul appareil. X32 : le bon Wi-Fi."], ["Fermez et rouvrez l'appli", "Ne redémarrez jamais la console en pleine soirée."], ["Réglez à la main", "Flow 8 : faders. X32 : écran du rack, ou ordinateur en câble Ethernet."]] },
];
/** Retard d'une enceinte de rappel, en millisecondes. */
export const delayMs = (meters: number, temp = 20, margin = 10) => (meters > 0 ? Math.round((meters / (331.3 + 0.606 * temp)) * 1000 + margin) : 0);
