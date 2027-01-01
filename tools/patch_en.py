# Correzioni al codice solo per la versione inglese (ordine delle parole diverso dall'italiano)
PATCH = [
 ("simulation/components/Barter_officine.js",
  '"nome": ECONOMIA_EQUIP[tipo].nome + " " + l.nome };',
  '"nome": l.nome + " " + ECONOMIA_EQUIP[tipo].nome };'),
 ("gui/session/zcomandi_economia.js",
  'off.nomeGruppo + " " + l.nome + ": "',
  '(/^(of|with) /.test(l.nome) ? off.nomeGruppo + " " + l.nome : l.nome + " " + off.nomeGruppo) + ": "'),
]
PATCH += [
 ("simulation/components/Barter_umore.js", '[70, "contento", "contento", 1.1]', '[70, "contento", "happy", 1.1]'),
 ("simulation/components/Barter_umore.js", '[40, "tranquillo", "tranquillo", 1]', '[40, "tranquillo", "calm", 1]'),
 ("simulation/components/Barter_umore.js", '[20, "scontento", "scontento", 0.85]', '[20, "scontento", "unhappy", 0.85]'),
 ("simulation/components/Barter_umore.js", '"taxes (" + gruppo + ") at "',
  '"taxes (" + ({ "lavoratori": "workers", "mercanti": "merchants", "guerrieri": "warriors" }[gruppo] || gruppo) + ") at "'),
 ("simulation/components/Barter_citta.js", '"nome": "cibo"', '"nome": "food"'),
 ("simulation/components/Barter_citta.js", '"nome": "legna"', '"nome": "wood"'),
 ("simulation/components/Barter_citta.js", '"nome": "pietra"', '"nome": "stone"'),
 ("simulation/components/Barter_citta.js", '"nome": "metallo"', '"nome": "metal"'),
 ("simulation/components/Barter_pilota_sviluppo.js", '{ "food": "cibo", "wood": "legna", "stone": "pietra", "metal": "metallo" }', '{ "food": "food", "wood": "wood", "stone": "stone", "metal": "metal" }'),
 ("gui/session/merci_economia.js", '{ "food": "cibo", "wood": "legna", "metal": "metallo", "stone": "pietra" }', '{ "food": "food", "wood": "wood", "metal": "metal", "stone": "stone" }'),
]
