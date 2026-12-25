/** Réglages techniques par défaut de l'assistant sono & lumière (personnalisables dans Matériel › Réglages techniques). */
export type SrcDef = { n: string; h: number; b: [number, number, number][]; c: string; r: string; s: string; f: string };
export const SRC_DEFAULTS: Record<string, SrcDef> = {
 "discours": {
  "n": "Discours",
  "h": 120,
  "b": [
   [
    300,
    -3,
    0.8
   ],
   [
    3500,
    2,
    0.9
   ]
  ],
  "c": "3:1",
  "r": "3 à 6 dB",
  "s": "Creuse un peu les bas-médiums : la voix sonne moins « carton ». Ajoute un peu de clarté seulement si on comprend mal.",
  "f": "Pas d'effet. Micro à deux doigts de la bouche."
 },
 "invite": {
  "n": "Micro invités",
  "h": 150,
  "b": [
   [
    300,
    -3,
    0.8
   ]
  ],
  "c": "3:1",
  "r": "4 à 6 dB",
  "s": "Creuse un peu les bas-médiums. Les invités parlent trop fort ou trop bas : le compresseur aide.",
  "f": "Pas d'effet. Garde la main sur le fader."
 },
 "serre": {
  "n": "Serre-tête",
  "h": 150,
  "b": [
   [
    500,
    -5,
    0.8
   ]
  ],
  "c": "2:1",
  "r": "2 à 3 dB",
  "s": "Creuse nettement autour de 500 Hz. Si ça siffle, cherche la note dans Outils et coupe-la.",
  "f": "Pas d'effet. L'orateur reste derrière les enceintes."
 },
 "musique": {
  "n": "Musique",
  "h": 0,
  "b": [],
  "c": "",
  "r": "",
  "s": "Ne touche à rien : le morceau est déjà mixé. Corrige la salle sur la sortie générale.",
  "f": "Limiteur sur la sortie générale."
 },
 "chant": {
  "n": "Chant",
  "h": 100,
  "b": [
   [
    320,
    -3,
    0.8
   ],
   [
    4000,
    2,
    0.9
   ],
   [
    10000,
    1.5,
    1
   ]
  ],
  "c": "3:1",
  "r": "3 à 6 dB",
  "s": "Creuse un peu les bas-médiums, ajoute un peu de présence.",
  "f": "Un peu de réverbération. Coupe-la quand le chanteur parle au public."
 },
 "choeur": {
  "n": "Chœurs",
  "h": 120,
  "b": [
   [
    320,
    -3,
    0.8
   ],
   [
    4000,
    1,
    0.9
   ]
  ],
  "c": "3:1",
  "r": "3 à 6 dB",
  "s": "Comme le chant, un peu moins de présence.",
  "f": "Même réverbération, niveau sous le chant."
 },
 "gc": {
  "n": "Grosse caisse",
  "h": 0,
  "b": [
   [
    70,
    3,
    0.7
   ],
   [
    350,
    -4,
    0.8
   ],
   [
    3500,
    3,
    0.8
   ]
  ],
  "c": "4:1",
  "r": "4 à 6 dB",
  "s": "Renforce le bas, creuse le milieu, ajoute l'attaque.",
  "f": "Gate pour fermer entre les coups."
 },
 "cc": {
  "n": "Caisse claire",
  "h": 100,
  "b": [
   [
    200,
    2,
    0.7
   ],
   [
    5000,
    3,
    0.8
   ]
  ],
  "c": "3:1",
  "r": "3 à 5 dB",
  "s": "Un peu de corps en bas, du claquant en haut.",
  "f": "Réverbération courte possible."
 },
 "oh": {
  "n": "Ambiance batterie",
  "h": 250,
  "b": [],
  "c": "",
  "r": "",
  "s": "Laisse à plat.",
  "f": "Souvent inutile en petite salle."
 },
 "basse": {
  "n": "Basse",
  "h": 40,
  "b": [
   [
    250,
    -3,
    0.8
   ],
   [
    800,
    2,
    0.8
   ]
  ],
  "c": "4:1",
  "r": "4 à 8 dB",
  "s": "Creuse un peu à 250 Hz, remonte à 800 Hz pour distinguer les notes.",
  "f": "Pas d'effet. Passe par un boîtier de direct."
 },
 "gelec": {
  "n": "Guitare élec",
  "h": 100,
  "b": [
   [
    3000,
    -2,
    0.8
   ]
  ],
  "c": "",
  "r": "",
  "s": "Baisse vers 3 kHz seulement si le son est aigre.",
  "f": "Micro contre la grille, un peu décentré."
 },
 "gacou": {
  "n": "Guitare acoustique",
  "h": 90,
  "b": [
   [
    220,
    -3,
    0.8
   ],
   [
    2500,
    -2,
    0.8
   ]
  ],
  "c": "3:1",
  "r": "2 à 4 dB",
  "s": "Creuse un peu le bas, adoucis si le capteur est dur.",
  "f": "Réverbération légère. Boîtier de direct."
 },
 "clavier": {
  "n": "Clavier",
  "h": 40,
  "b": [],
  "c": "",
  "r": "",
  "s": "Laisse à plat.",
  "f": "Volume du clavier vers 75 %."
 },
 "sax": {
  "n": "Saxophone",
  "h": 120,
  "b": [
   [
    2500,
    -2,
    0.8
   ]
  ],
  "c": "3:1",
  "r": "2 à 4 dB",
  "s": "Baisse vers 2,5 kHz si le son agresse.",
  "f": "Réverbération légère."
 }
};

/** fiche : [titre, essais [titre, détail, lien vers Outils ?]] */
export const SOS_DEFAULTS: Record<string, [string, [string, string, string?][]]> = {
 "siffle": [
  "Ça siffle",
  [
   [
    "Baisse le micro",
    "Tout de suite, au fader. Le sifflement s'arrête."
   ],
   [
    "Rapproche le micro de la bouche",
    "À deux doigts, sans tenir la grille."
   ],
   [
    "Éloigne-le des enceintes",
    "Celui qui parle passe derrière la façade, pas devant."
   ],
   [
    "Coupe les autres micros",
    "Chaque micro ouvert inutile aggrave."
   ],
   [
    "Coupe la note",
    "Trouve-la avec l'outil, puis baisse-la de 3 à 6 dB sur la voie du micro.",
    "outils"
   ]
  ]
 ],
 "muet": [
  "Plus de son",
  [
   [
    "Regarde le volume général",
    "Master monté ? Coupure (mute) enlevée ?"
   ],
   [
    "Regarde les enceintes",
    "Voyant allumé ? Sinon : prise, multiprise, disjoncteur."
   ],
   [
    "Regarde la voie",
    "Le niveau bouge à l'écran ? Alors le problème est après la console."
   ],
   [
    "Change le câble de façade",
    "Prends un XLR de secours."
   ],
   [
    "Passe par le secours",
    "Contrôleur ou téléphone branché directement sur l'enceinte."
   ]
  ]
 ],
 "voie": [
  "Une voie muette",
  [
   [
    "Voie coupée ou fader en bas ?",
    "Enlève le mute, monte à 0."
   ],
   [
    "Micro allumé ?",
    "Interrupteur, pile neuve, même canal que le récepteur."
   ],
   [
    "Bon trou ?",
    "Vérifie le numéro d'entrée dans Régler."
   ],
   [
    "Change le câble",
    "Essaie avec un câble qui marche sur une autre voie."
   ],
   [
    "Micro statique ?",
    "Il lui faut le 48 V. Les autres, non."
   ]
  ]
 ],
 "coupe": [
  "Le micro coupe",
  [
   [
    "Prends le micro filaire",
    "Le discours d'abord, le dépannage après."
   ],
   [
    "Change la pile",
    "Même si le voyant est vert."
   ],
   [
    "Rapproche le récepteur",
    "En hauteur, en vue du micro, loin du routeur et du DMX sans fil."
   ],
   [
    "Change de canal",
    "Micro éteint, cherche une fréquence libre, puis resynchronise."
   ],
   [
    "Garde le filaire",
    "En 2,4 GHz, salle pleine, la coupure reviendra."
   ]
  ]
 ],
 "ronfle": [
  "Ça ronfle",
  [
   [
    "Trouve la voie",
    "Baisse les faders un par un. Le bruit part avec la coupable."
   ],
   [
    "Débranche le chargeur de l'ordi",
    "Si ça s'arrête, c'est lui."
   ],
   [
    "Boîtier de direct",
    "Sur cette source, bouton GROUND LIFT enclenché."
   ],
   [
    "Même prise pour tout le son",
    "Et l'éclairage sur une autre. Ne coupe jamais la terre."
   ]
  ]
 ],
 "sature": [
  "Ça grésille",
  [
   [
    "Regarde le contrôleur",
    "Dans le rouge ? Baisse le master du contrôleur."
   ],
   [
    "Regarde l'entrée",
    "Voyant CLIP ? Baisse le gain, pas le fader."
   ],
   [
    "Regarde l'enceinte",
    "Voyant LIMIT fixe ? Baisse le volume général."
   ],
   [
    "Change le câble",
    "Un XLR abîmé crache."
   ]
  ]
 ],
 "voix": [
  "Voix pas claire",
  [
   [
    "Rapproche le micro",
    "C'est neuf fois sur dix la solution."
   ],
   [
    "Baisse la musique",
    "De moitié pendant qu'on parle."
   ],
   [
    "Allume le coupe-bas",
    "Vers 120 Hz."
   ],
   [
    "Creuse autour de 300 Hz",
    "De 3 dB. Si la voix pique, baisse plutôt vers 3 kHz."
   ]
  ]
 ],
 "lum": [
  "Lumière folle",
  [
   [
    "Coupe tout avec BLACKOUT",
    "Sur le Wolfmix. Ça te laisse le temps de chercher."
   ],
   [
    "Regarde le premier appareil muet",
    "Le câble juste avant lui est le coupable. Change-le."
   ],
   [
    "Vérifie l'adresse et le mode",
    "Sur l'écran de l'appareil, compare avec l'onglet Lumière."
   ],
   [
    "Bouchon sur le dernier appareil",
    "Sans lui, les lyres tremblent."
   ],
   [
    "Débranche l'appareil en cause",
    "Relie celui d'avant à celui d'après et continue."
   ]
  ]
 ],
 "appli": [
  "Appli perdue",
  [
   [
    "Rapproche-toi de la console",
    "Le son continue, rien n'est perdu."
   ],
   [
    "Vérifie la connexion",
    "Flow 8 : Bluetooth, un seul appareil connecté. X32 : le bon Wi-Fi."
   ],
   [
    "Ferme et rouvre l'appli",
    "Ne redémarre jamais la console en pleine soirée."
   ],
   [
    "Règle à la main",
    "Flow 8 : faders. X32 : écran du rack, ou ordinateur en câble Ethernet."
   ]
  ]
 ]
};

/** moment : [nom, couleurs, lyres, wash, PAR] */
export const MOOD_DEFAULTS: Record<string, [string, string[], string, string, string][]> = {
 "dj": [
  [
   "Accueil",
   [
    "#ffae2b",
    "#fff3d6"
   ],
   "Fixes vers le plafond, un motif doux",
   "Ambre à 30 %",
   "Ambre fixe sur les murs"
  ],
  [
   "Repas",
   [
    "#ffae2b",
    "#ff7a3c"
   ],
   "Éteintes",
   "Éteintes ou ambre très bas",
   "Ambre à 40 %, sans mouvement"
  ],
  [
   "Discours",
   [
    "#fff3d6",
    "#fff3d6"
   ],
   "Éteintes",
   "Blanc chaud fixe vers l'orateur, jamais dans ses yeux",
   "Ambre à 30 %"
  ],
  [
   "Ouverture de bal",
   [
    "#1f4fe0",
    "#fff3d6"
   ],
   "Blanc, rotation très lente avec prisme",
   "Bleu fixe sur la piste",
   "Bleu à 40 %. Fumée lourde ici"
  ],
  [
   "Dancefloor",
   [
    "#e0309b",
    "#36c9f0",
    "#7a35e0"
   ],
   "Balayage au tempo, motifs",
   "Une couleur sur deux, alternée",
   "Chenillard lent"
  ],
  [
   "Temps fort",
   [
    "#fff3d6",
    "#e5262b"
   ],
   "Tout blanc, rapide, sur le refrain",
   "Flash bref, puis noir",
   "Rouge plein"
  ],
  [
   "Slow",
   [
    "#1f4fe0",
    "#7a35e0"
   ],
   "Lentes, croisées au plafond",
   "Bleu à 40 %",
   "Violet fixe"
  ],
  [
   "Fin de soirée",
   [
    "#ffae2b",
    "#fff3d6"
   ],
   "Éteintes",
   "Blanc chaud à 60 %",
   "Ambre : on y voit pour partir"
  ]
 ],
 "ceremonie": [
  [
   "Accueil",
   [
    "#ffae2b",
    "#fff3d6"
   ],
   "Aucune",
   "Aucune",
   "Ambre fixe derrière l'officiant"
  ],
  [
   "Cérémonie",
   [
    "#fff3d6",
    "#fff3d6"
   ],
   "Aucune",
   "Aucune",
   "Blanc chaud, aucun changement"
  ],
  [
   "Cocktail",
   [
    "#ffae2b",
    "#e0309b"
   ],
   "Aucune",
   "Aucune",
   "Ambre et rose, fixes"
  ]
 ],
 "groupe": [
  [
   "Entre deux morceaux",
   [
    "#1f4fe0",
    "#1f4fe0"
   ],
   "Éteintes",
   "Bleu à 30 %",
   "Bleu à 30 %"
  ],
  [
   "Ballade",
   [
    "#1f4fe0",
    "#ffae2b"
   ],
   "Lentes, derrière le chanteur",
   "Ambre de face à 40 %",
   "Bleu sur le fond"
  ],
  [
   "Morceau rapide",
   [
    "#e5262b",
    "#ffae2b",
    "#fff3d6"
   ],
   "Balayage au tempo",
   "Rouge et ambre alternés",
   "Rouge plein"
  ],
  [
   "Solo",
   [
    "#fff3d6",
    "#7a35e0"
   ],
   "Croisées sur le musicien",
   "Violet bas",
   "Violet à 30 %"
  ],
  [
   "Salut",
   [
    "#fff3d6",
    "#ffae2b"
   ],
   "Vers le public, au-dessus des têtes",
   "Blanc chaud plein",
   "Ambre plein"
  ]
 ],
 "conference": [
  [
   "Accueil",
   [
    "#36c9f0",
    "#fff3d6"
   ],
   "Aucune",
   "Blanc fixe",
   "À la couleur du client"
  ],
  [
   "Prise de parole",
   [
    "#fff3d6",
    "#fff3d6"
   ],
   "Aucune",
   "Blanc à 45 degrés de chaque côté",
   "Couleur du client à 30 %, sans bouger"
  ],
  [
   "Pause",
   [
    "#ffae2b",
    "#fff3d6"
   ],
   "Aucune",
   "Blanc chaud bas",
   "Ambre fixe"
  ]
 ]
};
