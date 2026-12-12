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
]
