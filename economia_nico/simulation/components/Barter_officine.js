// Mod economia, officine e merci: la fattoria fa il pane, la fucina attrezzi, spade, lance, scudi e archi.
// Il lavoro lo fanno i civili messi a fare gli artigiani. Le merci si vendono al mercato
// (ogni citta' ha il suo prezzo, vedi Barter_citta.js) oppure ai propri uomini, a meta' prezzo.

// Equipaggiamento che si indossa: spade, scudi e archi, a 4 livelli. Ogni livello e' una merce a se'
// ("spada1".."arco4"), prodotta nella fucina. bonus: danni (spada, arco) o livelli di resistenza (scudo).
const ECONOMIA_EQUIP = {
	"spada": { "nome": "Sword", "plurale": "Swords", "livelli": [
		{ "nome": "Iron",       "ricetta": { "wood": 2, "metal": 6 },  "prezzo": 30,  "manutenzione": 1, "bonus": 1.10, "secondi": 30 },
		{ "nome": "Steel",     "ricetta": { "wood": 2, "metal": 12 }, "prezzo": 80,  "manutenzione": 2, "bonus": 1.25, "secondi": 45 },
		{ "nome": "Hardened",    "ricetta": { "wood": 3, "metal": 20 }, "prezzo": 160, "manutenzione": 4, "bonus": 1.45, "secondi": 60 },
		{ "nome": "Legendary", "ricetta": { "wood": 4, "metal": 32 }, "prezzo": 300, "manutenzione": 7, "bonus": 1.70, "secondi": 90 }] },
	"scudo": { "nome": "Shield", "plurale": "Shields", "livelli": [
		{ "nome": "Wooden",   "ricetta": { "wood": 8, "metal": 2 },  "prezzo": 25,  "manutenzione": 1, "bonus": 1, "secondi": 30 },
		{ "nome": "Bronze",  "ricetta": { "wood": 6, "metal": 8 },  "prezzo": 65,  "manutenzione": 2, "bonus": 2, "secondi": 45 },
		{ "nome": "Iron",   "ricetta": { "wood": 6, "metal": 16 }, "prezzo": 130, "manutenzione": 3, "bonus": 3, "secondi": 60 },
		{ "nome": "Steel", "ricetta": { "wood": 8, "metal": 26 }, "prezzo": 240, "manutenzione": 5, "bonus": 4, "secondi": 90 }] },
	"arco": { "nome": "Bow", "plurale": "Bows", "livelli": [
		{ "nome": "Simple",   "ricetta": { "wood": 8 },                "prezzo": 25,  "manutenzione": 1, "bonus": 1.10, "secondi": 30 },
		{ "nome": "Reinforced", "ricetta": { "wood": 10, "metal": 3 },   "prezzo": 70,  "manutenzione": 2, "bonus": 1.25, "secondi": 45 },
		{ "nome": "Composite",  "ricetta": { "wood": 12, "metal": 8 },   "prezzo": 140, "manutenzione": 4, "bonus": 1.45, "secondi": 60 },
		{ "nome": "Legendary","ricetta": { "wood": 14, "metal": 16 },  "prezzo": 260, "manutenzione": 6, "bonus": 1.70, "secondi": 90 }] },
	"lancia": { "nome": "Spear", "plurale": "Spears", "livelli": [
		{ "nome": "Ash", "ricetta": { "wood": 6, "metal": 2 },   "prezzo": 25,  "manutenzione": 1, "bonus": 1.10, "secondi": 30 },
		{ "nome": "Bronze",   "ricetta": { "wood": 6, "metal": 6 },   "prezzo": 70,  "manutenzione": 2, "bonus": 1.25, "secondi": 45 },
		{ "nome": "Iron",    "ricetta": { "wood": 7, "metal": 12 },  "prezzo": 140, "manutenzione": 4, "bonus": 1.45, "secondi": 60 },
		{ "nome": "Steel",  "ricetta": { "wood": 8, "metal": 20 },  "prezzo": 260, "manutenzione": 6, "bonus": 1.70, "secondi": 90 }] }
};
Barter.prototype.ECONOMIA_EQUIP = ECONOMIA_EQUIP;

// Vestiti e gioielli, a 4 livelli. Si indossano: danno contentezza (umore) per un certo numero di giorni.
// Chi li compra da solo tiene da parte altri denari (ECONOMIA_RISERVA_LUSSO). "richiesta": abitanti per pezzo richiesto.
const ECONOMIA_ABITI = {
	"vestiti": { "nome": "Clothes", "plurale": "Clothes", "richiesta": 50, "livelli": [
		{ "nome": "semplici", "ricetta": { "food": 3, "wood": 3 },              "prezzo": 40,  "umore": 4,  "durata": 20, "secondi": 30 },
		{ "nome": "of wool",  "ricetta": { "food": 4, "wood": 4 },              "prezzo": 80,  "umore": 7,  "durata": 25, "secondi": 45 },
		{ "nome": "dyed",    "ricetta": { "food": 6, "wood": 4, "stone": 2 },  "prezzo": 160, "umore": 11, "durata": 30, "secondi": 60 },
		{ "nome": "of silk",  "ricetta": { "food": 8, "wood": 6, "metal": 4 },  "prezzo": 300, "umore": 16, "durata": 40, "secondi": 90 }] },
	"gioielli": { "nome": "Jewellery", "plurale": "Jewellery", "richiesta": 150, "livelli": [
		{ "nome": "of copper",   "ricetta": { "metal": 4, "stone": 2 },   "prezzo": 90,  "umore": 6,  "durata": 40, "secondi": 30 },
		{ "nome": "of silver", "ricetta": { "metal": 8, "stone": 3 },   "prezzo": 180, "umore": 10, "durata": 50, "secondi": 45 },
		{ "nome": "of gold",     "ricetta": { "metal": 14, "stone": 4 },  "prezzo": 340, "umore": 15, "durata": 60, "secondi": 60 },
		{ "nome": "with gems", "ricetta": { "metal": 20, "stone": 10 }, "prezzo": 600, "umore": 22, "durata": 80, "secondi": 90 }] }
};
Barter.prototype.ECONOMIA_ABITI = ECONOMIA_ABITI;
const ECONOMIA_PREZZO_INTERNO = 0.4;      // chi compra da solo paga questa parte del prezzo di citta'
Barter.prototype.ECONOMIA_PREZZO_INTERNO = ECONOMIA_PREZZO_INTERNO;

const ECONOMIA_MERCI = {
	"pane":     { "ricetta": { "food": 6, "wood": 2 },  "prezzo": 14, "interno": 4,  "durata": 2 },
	"attrezzi": { "ricetta": { "wood": 6, "metal": 4 }, "prezzo": 22, "interno": 8,  "durata": 5, "riparazione": 2 },
	// Merci di consumo e da indossare. uso: quando una persona le compra da sola ("scontento": umore sotto 40;
	// "ferito": meno del 60% dei punti vita, la medicina cura subito; "sempre": se ha denari da parte).
	// umore: punti di contentezza finche' dura (giorni).
	"vino":      { "ricetta": { "food": 4, "wood": 1 },  "prezzo": 18, "interno": 7,  "durata": 3,  "nome": "Wine",      "uso": "scontento", "umore": 10 },
	"ceramiche": { "ricetta": { "wood": 2, "stone": 4 }, "prezzo": 24, "interno": 10, "durata": 10, "nome": "Pottery", "uso": "scontento", "umore": 8 },
	"medicine":  { "ricetta": { "food": 3, "stone": 2 }, "prezzo": 30, "interno": 12, "durata": 0,  "nome": "Medicine",  "uso": "ferito", "cura": 0.4 }
};
// Quanti denari tiene da parte chi compra cose "da indossare" (oltre al prezzo).
const ECONOMIA_RISERVA_LUSSO = 30;
const ECONOMIA_OFFICINE = {
	"Farmstead": ["pane", "vino", "medicine"],
	"Forge": ["attrezzi"],
	// Case e mercati sono botteghe solo se il giocatore le "apre" dal bottone dell'edificio.
	"House": ["ceramiche"],
	"Market": []
};
const ECONOMIA_BOTTEGHE_APRIBILI = ["House", "Market"];
Barter.prototype.ECONOMIA_BOTTEGHE_APRIBILI = ECONOMIA_BOTTEGHE_APRIBILI;
// Colore dato (come moltiplicatore) agli edifici aperti come bottega.
const ECONOMIA_TINTA_BOTTEGA = { "House": [0.9, 1.07, 0.94], "Market": [0.92, 0.99, 1.1] };
Barter.prototype.ECONOMIA_TINTA_BOTTEGA = ECONOMIA_TINTA_BOTTEGA;
for (const serie in ECONOMIA_ABITI)
	ECONOMIA_ABITI[serie].livelli.forEach((l, i) =>
	{
		ECONOMIA_MERCI[serie + (i + 1)] = { "ricetta": l.ricetta, "prezzo": l.prezzo, "interno": Math.round(l.prezzo * ECONOMIA_PREZZO_INTERNO),
			"durata": l.durata, "serie": serie, "livello": i + 1, "secondi": l.secondi, "nome": ECONOMIA_ABITI[serie].nome + " " + l.nome,
			"uso": "sempre", "umore": l.umore, "indossa": true };
		(serie === "vestiti" ? ECONOMIA_OFFICINE.House : ECONOMIA_OFFICINE.Market).push(serie + (i + 1));
	});
for (const tipo in ECONOMIA_EQUIP)
	ECONOMIA_EQUIP[tipo].livelli.forEach((l, i) =>
	{
		ECONOMIA_MERCI[tipo + (i + 1)] = { "ricetta": l.ricetta, "prezzo": l.prezzo, "interno": Math.round(l.prezzo * ECONOMIA_PREZZO_INTERNO),
			"durata": 0, "tipo": tipo, "livello": i + 1, "secondi": l.secondi, "nome": l.nome + " " + ECONOMIA_EQUIP[tipo].nome };
		ECONOMIA_OFFICINE.Forge.push(tipo + (i + 1));
	});
// Le costanti di un file non si vedono dagli altri: questa serve alle citta'.
Barter.prototype.ECONOMIA_MERCI = ECONOMIA_MERCI;
// Una bottega produce un "gruppo" (spada, scudo, vestiti, pane...); per le serie a livelli decide la percentuale di ogni livello.
const gruppoDi = merce => ECONOMIA_MERCI[merce] ? (ECONOMIA_MERCI[merce].tipo || ECONOMIA_MERCI[merce].serie || merce) : merce;
const serieDi = gruppo => ECONOMIA_EQUIP[gruppo] || ECONOMIA_ABITI[gruppo] || null;
const ECONOMIA_GRUPPI = {};
for (const classe in ECONOMIA_OFFICINE)
{
	ECONOMIA_GRUPPI[classe] = [];
	for (const merce of ECONOMIA_OFFICINE[classe])
		if (!ECONOMIA_GRUPPI[classe].includes(gruppoDi(merce)))
			ECONOMIA_GRUPPI[classe].push(gruppoDi(merce));
}
// Icona di ogni gruppo (art/textures/ui/session/icons/merci/<nome>.png)
const ECONOMIA_ICONA_GRUPPO = { "spada": "spade", "lancia": "lance", "scudo": "scudi", "arco": "archi" };
const ECONOMIA_PESO_MASSIMO = 10;
const ECONOMIA_ARTIGIANI_PER_OFFICINA = 3;
const ECONOMIA_SECONDI_PER_PEZZO = 30;    // secondi di lavoro di un artigiano
Barter.prototype.ECONOMIA_SECONDI_PER_PEZZO_VISTA = ECONOMIA_SECONDI_PER_PEZZO;
const ECONOMIA_PAGA_PEZZO = 3;            // denari dalla cassa all'artigiano per ogni pezzo
const ECONOMIA_DISTANZA_LAVORO = 25;      // metri dal centro dell'officina
const ECONOMIA_RISERVA_ACQUISTI = 10;     // un uomo non scende sotto questa cifra per comprare
Barter.prototype.ECONOMIA_RISERVA_ACQUISTI = ECONOMIA_RISERVA_ACQUISTI;
const ECONOMIA_UMORE_PANE = 6;
const ECONOMIA_UMORE_SOGLIA_MERCI = 40;   // sotto questo umore chi puo' compra vino e ceramiche
const ECONOMIA_BONUS_ATTREZZI = 1.15;
const ECONOMIA_BONUS_ARMI = 1.15;

/**
 * Magazzini delle merci di un giocatore: uno per citta' (chiave = il centro civico; 0 = senza citta'),
 * piu' le scelte di vendita agli uomini. Le vecchie partite avevano un magazzino solo: passa nel "0".
 */
Barter.prototype.EconomiaMagazzinoMerci = function(giocatore)
{
	if (!this.economiaMerci)
		this.economiaMerci = new Map();
	let dati = this.economiaMerci.get(giocatore);
	if (!dati)
	{
		dati = { "citta": {}, "aiMiei": {}, "prodotte": {} };
		for (const merce in ECONOMIA_MERCI)
		{
			dati.aiMiei[merce] = true;
			dati.prodotte[merce] = 0;
		}
		for (const tipo in Object.assign({}, ECONOMIA_EQUIP, ECONOMIA_ABITI))
			dati.aiMiei[tipo] = true;
		dati.aiAcceso55 = true;
		this.economiaMerci.set(giocatore, dati);
	}
	// Dalla 0.0.55 la vendita ai propri uomini parte accesa: nelle vecchie partite si accende una volta sola.
	if (!dati.aiAcceso55)
	{
		for (const merce in ECONOMIA_MERCI)
			dati.aiMiei[merce] = true;
		for (const tipo in Object.assign({}, ECONOMIA_EQUIP, ECONOMIA_ABITI))
			dati.aiMiei[tipo] = true;
		dati.aiAcceso55 = true;
	}
	if (dati.scorte)
	{
		dati.citta = { "0": dati.scorte };
		delete dati.scorte;
	}
	// Vestiti e gioielli di 0.0.50 non avevano livelli: passano al livello 1.
	for (const chiave in dati.citta)
		for (const vecchia of ["vestiti", "gioielli"])
			if (dati.citta[chiave][vecchia] !== undefined)
			{
				dati.citta[chiave][vecchia + "1"] = (dati.citta[chiave][vecchia + "1"] || 0) + (dati.citta[chiave][vecchia] || 0);
				delete dati.citta[chiave][vecchia];
			}
	// Le vecchie partite non hanno le merci nuove: niente valori mancanti (diventerebbero NaN).
	for (const merce in ECONOMIA_MERCI)
		if (dati.prodotte[merce] === undefined)
			dati.prodotte[merce] = 0;
	return dati;
};

/** Pezzi di una merce nel magazzino di una citta'; con citta null il totale di tutte. Solo lettura. */
Barter.prototype.EconomiaScortaMerce = function(giocatore, citta, merce)
{
	const magazzini = this.EconomiaMagazziniLettura(giocatore);
	if (citta === null || citta === undefined)
	{
		let totale = 0;
		for (const chiave in magazzini)
			totale += magazzini[chiave][merce] || 0;
		return totale;
	}
	return magazzini[citta] && magazzini[citta][merce] || 0;
};

/** I magazzini di citta' di un giocatore senza creare nulla (per l'interfaccia). Solo lettura. */
Barter.prototype.EconomiaMagazziniLettura = function(giocatore)
{
	const dati = this.economiaMerci && this.economiaMerci.get(giocatore);
	return !dati ? {} : dati.citta || (dati.scorte ? { "0": dati.scorte } : {});
};

Barter.prototype.EconomiaMuoviMerce = function(giocatore, citta, merce, quanti)
{
	const dati = this.EconomiaMagazzinoMerci(giocatore);
	const chiave = citta || 0;
	if (!dati.citta[chiave])
		dati.citta[chiave] = {};
	dati.citta[chiave][merce] = Math.max(0, (dati.citta[chiave][merce] || 0) + quanti);
};

/** In che magazzino finisce (o da quale si prende) per un edificio o una persona: la sua citta', o 0. Solo lettura. */
Barter.prototype.EconomiaChiaveMagazzino = function(giocatore, ent)
{
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return 0;
	return this.EconomiaCittaPunto(cmpPosition.GetPosition2D(), giocatore) || 0;
};

/** Una volta al secondo: le merci di una citta' perduta (centro distrutto o preso) vanno perse; quelle senza citta' passano al primo centro. */
Barter.prototype.EconomiaRiordinaMagazzini = function(giocatore)
{
	const dati = this.EconomiaMagazzinoMerci(giocatore);
	for (const chiave in dati.citta)
	{
		if (chiave === "0")
			continue;
		const cmpOwnership = Engine.QueryInterface(+chiave, IID_Ownership);
		if (cmpOwnership && cmpOwnership.GetOwner() === giocatore)
			continue;
		const perse = Object.keys(dati.citta[chiave]).reduce((n, merce) => n + dati.citta[chiave][merce], 0);
		delete dati.citta[chiave];
		if (perse)
			this.EconomiaAvviso(giocatore, "Lost " + perse + " goods: the city that held them is no longer yours.");
	}
	if (dati.citta[0] && Object.keys(dati.citta[0]).some(merce => dati.citta[0][merce] > 0))
	{
		const centri = this.EconomiaCentri(giocatore);
		if (centri.length)
		{
			for (const merce in dati.citta[0])
				this.EconomiaMuoviMerce(giocatore, centri[0], merce, dati.citta[0][merce]);
			delete dati.citta[0];
		}
	}
};

/** Che officina e' un edificio finito ("Farmstead" o "Forge"); null se non lo e'. Solo lettura. */
Barter.prototype.EconomiaTipoOfficina = function(ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity || Engine.QueryInterface(ent, IID_Foundation))
		return null;
	const aperte = this.economiaProduzione;
	return Object.keys(ECONOMIA_OFFICINE).find(classe => cmpIdentity.HasClass(classe) &&
		(!ECONOMIA_BOTTEGHE_APRIBILI.includes(classe) || !!aperte && aperte.has(ent))) || null;
};

/** Una casa o un mercato finito che non e' ancora una bottega ("House" o "Market"); null altrimenti. Solo lettura. */
Barter.prototype.EconomiaApribile = function(ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity || Engine.QueryInterface(ent, IID_Foundation) || this.EconomiaTipoOfficina(ent))
		return null;
	return ECONOMIA_BOTTEGHE_APRIBILI.find(classe => cmpIdentity.HasClass(classe)) || null;
};

/** Da' o toglie il colore di bottega a una casa o a un mercato. */
Barter.prototype.EconomiaTingiBottega = function(ent, tipo)
{
	const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
	if (cmpVisual)
		cmpVisual.SetShadingColor(...(tipo ? ECONOMIA_TINTA_BOTTEGA[tipo] : [1, 1, 1]), 1);
};

/** Il gruppo che una bottega produce (spada, vestiti, pane...). Solo lettura. */
Barter.prototype.EconomiaGruppoBottega = function(ent)
{
	const tipo = this.EconomiaTipoOfficina(ent);
	if (!tipo)
		return null;
	const scelto = this.economiaProduzione && this.economiaProduzione.get(ent);
	// Un prodotto che non esiste piu' (vecchie partite: "armi") torna quello di base.
	const gruppo = scelto && (ECONOMIA_MERCI.hasOwnProperty(scelto) || serieDi(scelto)) ? gruppoDi(scelto) : null;
	return gruppo && ECONOMIA_GRUPPI[tipo].includes(gruppo) ? gruppo : ECONOMIA_GRUPPI[tipo][0];
};

/** Il peso di ogni livello per una serie (0 = quel livello non si fa). Solo lettura; null se il gruppo non ha livelli. */
Barter.prototype.EconomiaPesiBottega = function(ent)
{
	const gruppo = this.EconomiaGruppoBottega(ent);
	const serie = gruppo && serieDi(gruppo);
	if (!serie)
		return null;
	const mix = this.economiaMix && this.economiaMix.get(ent);
	if (mix && mix.pesi[gruppo])
		return mix.pesi[gruppo];
	// Vecchie partite: la bottega faceva un solo livello (es. "spada3").
	const scelto = this.economiaProduzione && this.economiaProduzione.get(ent);
	const pesi = serie.livelli.map(() => 0);
	const vecchio = scelto && ECONOMIA_MERCI[scelto] && gruppoDi(scelto) === gruppo ? ECONOMIA_MERCI[scelto].livello : 1;
	pesi[vecchio - 1] = 1;
	return pesi;
};

/**
 * Il prossimo pezzo che la bottega fa. Per le serie segue le percentuali: sceglie il livello piu' "in arretrato"
 * rispetto ai pezzi gia' fatti (nessun caso: stesso risultato su tutti i computer). Con le scorte salta i livelli
 * di cui mancano le materie prime. Solo lettura.
 */
Barter.prototype.EconomiaProdotto = function(ent, scorte)
{
	const gruppo = this.EconomiaGruppoBottega(ent);
	if (!gruppo)
		return null;
	const pesi = this.EconomiaPesiBottega(ent);
	if (!pesi)
		return gruppo;
	const mix = this.economiaMix && this.economiaMix.get(ent);
	const fatti = mix && mix.fatti[gruppo] ? mix.fatti[gruppo] : pesi.map(() => 0);
	const totale = fatti.reduce((a, b) => a + b, 0);
	const somma = pesi.reduce((a, b) => a + b, 0) || 1;
	const candidati = [];
	pesi.forEach((peso, i) =>
	{
		if (peso > 0)
			candidati.push({ "merce": gruppo + (i + 1), "valore": peso / somma * (totale + 1) - fatti[i], "i": i });
	});
	if (!candidati.length)
		return gruppo + "1";
	candidati.sort((a, b) => b.valore - a.valore || a.i - b.i);
	if (scorte)
	{
		const possibile = candidati.find(c => Object.keys(ECONOMIA_MERCI[c.merce].ricetta).every(r => scorte[r] >= ECONOMIA_MERCI[c.merce].ricetta[r]));
		if (possibile)
			return possibile.merce;
	}
	return candidati[0].merce;
};

/** La bottega ha fatto un pezzo: si ricorda per rispettare le percentuali. */
Barter.prototype.EconomiaContaPezzo = function(ent, merce)
{
	const gruppo = gruppoDi(merce), serie = serieDi(gruppo);
	if (!serie)
		return;
	if (!this.economiaMix)
		this.economiaMix = new Map();
	let mix = this.economiaMix.get(ent);
	if (!mix)
	{
		mix = { "pesi": {}, "fatti": {} };
		this.economiaMix.set(ent, mix);
	}
	if (!mix.pesi[gruppo])
		mix.pesi[gruppo] = this.EconomiaPesiBottega(ent).slice();
	if (!mix.fatti[gruppo])
		mix.fatti[gruppo] = mix.pesi[gruppo].map(() => 0);
	++mix.fatti[gruppo][ECONOMIA_MERCI[merce].livello - 1];
};

/** Il giocatore cambia la percentuale di un livello (peso piu' o meno uno, da 0 a 10; almeno un livello resta). */
Barter.prototype.EconomiaCambiaPeso = function(giocatore, ent, livello, delta)
{
	if (!this.EconomiaOfficinaValida(giocatore, ent) || (delta !== 1 && delta !== -1))
		return;
	const gruppo = this.EconomiaGruppoBottega(ent);
	const serie = gruppo && serieDi(gruppo);
	if (!serie || !Number.isInteger(livello) || livello < 1 || livello > serie.livelli.length)
		return;
	const pesi = this.EconomiaPesiBottega(ent).slice();
	pesi[livello - 1] = Math.max(0, Math.min(ECONOMIA_PESO_MASSIMO, pesi[livello - 1] + delta));
	if (pesi.every(p => p === 0))
		return;
	if (!this.economiaMix)
		this.economiaMix = new Map();
	let mix = this.economiaMix.get(ent);
	if (!mix)
	{
		mix = { "pesi": {}, "fatti": {} };
		this.economiaMix.set(ent, mix);
	}
	mix.pesi[gruppo] = pesi;
	// Si riparte da zero: le nuove percentuali valgono dai prossimi pezzi.
	mix.fatti[gruppo] = pesi.map(() => 0);
	this.EconomiaBottegaAMano(ent, gruppo);
	this.EconomiaRidisegnaBottega(ent);
};

/** I pesi dei livelli tutti insieme (li usa il pilota); non fa niente se sono gia' quelli. */
Barter.prototype.EconomiaImpostaPesi = function(ent, gruppo, pesi)
{
	if (!this.economiaMix)
		this.economiaMix = new Map();
	let mix = this.economiaMix.get(ent);
	if (!mix)
	{
		mix = { "pesi": {}, "fatti": {} };
		this.economiaMix.set(ent, mix);
	}
	if (mix.pesi[gruppo] && mix.pesi[gruppo].every((p, i) => p === pesi[i]))
		return;
	mix.pesi[gruppo] = pesi.slice();
	mix.fatti[gruppo] = pesi.map(() => 0);
};

/** Il simbolo di una bottega (il nome del file in icons/merci e della bandiera); null se non e' una bottega. Solo lettura. */
Barter.prototype.EconomiaIconaBottega = function(ent)
{
	const gruppo = this.EconomiaGruppoBottega(ent);
	if (!gruppo || !(Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() > 0))
		return null;
	return ECONOMIA_ICONA_GRUPPO[gruppo] || gruppo;
};

const ECONOMIA_BANDIERA_ALTEZZA = 0.35;   // quota della bandiera: parte dell'altezza dell'edificio

/** La bandiera sopra il tetto di una bottega, col simbolo di cio' che produce. Si cambia, si toglie o si mette da sola. */
Barter.prototype.EconomiaBandieraBottega = function(ent)
{
	if (!this.economiaBandiere)
		this.economiaBandiere = new Map();
	const giocatore = Engine.QueryInterface(ent, IID_Ownership)?.GetOwner();
	const voluta = this.EconomiaIconaBottega(ent);
	const attuale = this.economiaBandiere.get(ent);
	if (attuale && attuale.nome === voluta && attuale.giocatore === giocatore)
		return;
	if (attuale)
	{
		Engine.DestroyEntity(attuale.ent);
		this.economiaBandiere.delete(ent);
	}
	const cmpPosition = voluta && Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return;
	const centro = cmpPosition.GetPosition2D();
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	const modello = cmpTemplateManager.GetTemplate(cmpTemplateManager.GetCurrentTemplateName(ent));
	const alto = +(modello?.StatusBars?.HeightOffset) || 8;
	const bandiera = Engine.AddEntity("special/economia_bottega_" + voluta);
	Engine.QueryInterface(bandiera, IID_Ownership).SetOwner(giocatore);
	const cmpBandiera = Engine.QueryInterface(bandiera, IID_Position);
	cmpBandiera.JumpTo(centro.x, centro.y);
	cmpBandiera.SetHeightOffset(alto * ECONOMIA_BANDIERA_ALTEZZA);
	this.economiaBandiere.set(ent, { "ent": bandiera, "nome": voluta, "giocatore": giocatore });
};

Barter.prototype.EconomiaRidisegnaBottega = function(ent)
{
	this.EconomiaBandieraBottega(ent);
};

/** Ogni tanto: le botteghe del giocatore rimettono la loro bandiera (anche dopo un caricamento) e quelle senza edificio spariscono. */
Barter.prototype.EconomiaRidisegnaBotteghe = function(giocatore)
{
	if (this.economiaBandiere)
		for (const [edificio, bandiera] of this.economiaBandiere)
			if (Engine.QueryInterface(edificio, IID_Ownership)?.GetOwner() !== bandiera.giocatore)
			{
				Engine.DestroyEntity(bandiera.ent);
				this.economiaBandiere.delete(edificio);
			}
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
		if (this.EconomiaTipoOfficina(ent))
		{
			const apribile = ECONOMIA_BOTTEGHE_APRIBILI.find(c => Engine.QueryInterface(ent, IID_Identity)?.HasClass(c));
			if (apribile)
				this.EconomiaTingiBottega(ent, apribile);
			this.EconomiaRidisegnaBottega(ent);
		}
};

/** Gli artigiani assegnati a un'officina. Solo lettura. */
Barter.prototype.EconomiaArtigiani = function(officina)
{
	const padrone = Engine.QueryInterface(officina, IID_Ownership)?.GetOwner();
	const elenco = [];
	if (this.economiaUnita)
		for (const [ent, scheda] of this.economiaUnita)
			if (scheda.officina === officina && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === padrone)
				elenco.push(ent);
	return elenco;
};

/** Se l'officina esiste ancora ed e' dello stesso padrone dell'artigiano. */
Barter.prototype.EconomiaOfficinaValida = function(giocatore, officina)
{
	return !!this.EconomiaTipoOfficina(officina) &&
		Engine.QueryInterface(officina, IID_Ownership)?.GetOwner() === giocatore;
};

Barter.prototype.EconomiaOfficinaVicina = function(giocatore, ent)
{
	const qui = Engine.QueryInterface(ent, IID_Position)?.GetPosition2D();
	let scelta = null;
	let distanza = Infinity;
	for (const altro of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		if (!this.EconomiaTipoOfficina(altro) || this.EconomiaArtigiani(altro).length >= ECONOMIA_ARTIGIANI_PER_OFFICINA)
			continue;
		const la = Engine.QueryInterface(altro, IID_Position);
		if (!la || !la.IsInWorld())
			continue;
		const d = qui.distanceTo(la.GetPosition2D());
		if (d < distanza)
		{
			scelta = altro;
			distanza = d;
		}
	}
	return scelta;
};

/** Se questa persona puo' mettersi a fare l'artigiano. Solo lettura. */
Barter.prototype.EconomiaPuoArtigiano = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	return !!scheda && !scheda.officina && !scheda.carriera && !scheda.mercenario &&
		this.EconomiaCategoria(ent) === "civile" && !!cmpIdentity && !cmpIdentity.HasClass("Trader");
};

/** Ordine del giocatore: le persone scelte vanno a lavorare nell'officina piu' vicina, oppure smettono. */
Barter.prototype.EconomiaOrdineArtigiano = function(giocatore, unita, azione)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	let assunti = 0;
	let senzaPosto = 0;
	for (const ent of unita)
	{
		const scheda = this.EconomiaMiaPersona(giocatore, ent);
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		if (!scheda || !cmpPosition || !cmpPosition.IsInWorld())
			continue;
		if (azione === "smetti")
		{
			if (scheda.officina)
				this.EconomiaLasciaOfficina(giocatore, scheda, "");
			continue;
		}
		if (!this.EconomiaPuoArtigiano(ent))
			continue;
		const officina = this.EconomiaOfficinaVicina(giocatore, ent);
		if (officina === null)
		{
			++senzaPosto;
			continue;
		}
		scheda.officina = officina;
		scheda.lavoro = 0;
		++assunti;
		Engine.QueryInterface(ent, IID_UnitAI)?.WalkToTarget(officina, false);
	}
	if (assunti || senzaPosto)
		this.EconomiaAvviso(giocatore, "New artisans: " + assunti + "." +
			(senzaPosto ? " No room (you need a shop with fewer than " + ECONOMIA_ARTIGIANI_PER_OFFICINA + " artisans): " + senzaPosto + "." : ""));
};

Barter.prototype.EconomiaLasciaOfficina = function(giocatore, scheda, motivo)
{
	delete scheda.officina;
	delete scheda.lavoro;
	if (motivo)
		this.EconomiaAvviso(giocatore, scheda.nome + " is no longer an artisan: " + motivo + ".");
};

/** Un'officina sostituita da un altro modello tiene prodotto e artigiani. */
Barter.prototype.EconomiaRinominaOfficina = function(vecchia, nuova)
{
	if (this.economiaProduzione && this.economiaProduzione.has(vecchia))
	{
		this.economiaProduzione.set(nuova, this.economiaProduzione.get(vecchia));
		this.economiaProduzione.delete(vecchia);
	}
	if (this.EconomiaBottegaScelta(vecchia))
	{
		this.EconomiaBottegaAMano(nuova, this.EconomiaBottegaScelta(vecchia));
		this.EconomiaBottegaAMano(vecchia, null);
	}
	if (this.economiaMix && this.economiaMix.has(vecchia))
	{
		this.economiaMix.set(nuova, this.economiaMix.get(vecchia));
		this.economiaMix.delete(vecchia);
	}
	if (this.economiaUnita)
		for (const scheda of this.economiaUnita.values())
			if (scheda.officina === vecchia)
				scheda.officina = nuova;
};

/** Le produzioni che un tipo di edificio puo' avere, per il menu della bottega. Solo lettura. */
Barter.prototype.EconomiaScelteBottega = function(classe)
{
	return (ECONOMIA_GRUPPI[classe] || []).map(gruppo => ({
		"gruppo": gruppo,
		"icona": ECONOMIA_ICONA_GRUPPO[gruppo] || gruppo,
		"nome": serieDi(gruppo) ? serieDi(gruppo).plurale : (ECONOMIA_MERCI[gruppo].nome || gruppo)
	}));
};

/**
 * Il giocatore sceglie cio' che fa una bottega (menu del bottone Bottega): una casa o un mercato diventano bottega con quel prodotto,
 * una fucina o una fattoria cambiano produzione. gruppo "chiudi" chiude una casa o un mercato aperti come bottega.
 */
Barter.prototype.EconomiaImpostaProdotto = function(giocatore, ent, gruppo)
{
	if (Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() !== giocatore)
		return;
	if (!this.economiaProduzione)
		this.economiaProduzione = new Map();
	const apribile = this.EconomiaApribile(ent);
	const tipo = apribile || this.EconomiaTipoOfficina(ent);
	if (!tipo)
		return;
	if (gruppo === "chiudi")
	{
		if (apribile || !ECONOMIA_BOTTEGHE_APRIBILI.includes(tipo))
			return;
		this.economiaProduzione.delete(ent);
		this.EconomiaBottegaAMano(ent, "chiudi");
		this.EconomiaTingiBottega(ent, null);
		this.EconomiaRidisegnaBottega(ent);
		return;
	}
	if (typeof gruppo !== "string" || !ECONOMIA_GRUPPI[tipo].includes(gruppo))
		return;
	this.economiaProduzione.set(ent, gruppo);
	this.EconomiaBottegaAMano(ent, gruppo);
	if (apribile)
		this.EconomiaTingiBottega(ent, apribile);
	this.EconomiaRidisegnaBottega(ent);
};

/** Il giocatore cambia cio' che produce una fucina. */
Barter.prototype.EconomiaCambiaProdotto = function(giocatore, ent)
{
	if (!this.economiaProduzione)
		this.economiaProduzione = new Map();
	// Una casa o un mercato diventa bottega al primo clic.
	const apribile = this.EconomiaApribile(ent);
	if (apribile)
	{
		if (Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() !== giocatore || !ECONOMIA_GRUPPI[apribile].length)
			return;
		this.economiaProduzione.set(ent, ECONOMIA_GRUPPI[apribile][0]);
		this.EconomiaTingiBottega(ent, apribile);
		this.EconomiaRidisegnaBottega(ent);
		return;
	}
	if (!this.EconomiaOfficinaValida(giocatore, ent))
		return;
	const tipo = this.EconomiaTipoOfficina(ent);
	const scelte = ECONOMIA_GRUPPI[tipo];
	const apribileTipo = ECONOMIA_BOTTEGHE_APRIBILI.includes(tipo);
	if (scelte.length < 2 && !apribileTipo)
		return;
	const dopo = scelte.indexOf(this.EconomiaGruppoBottega(ent)) + 1;
	if (apribileTipo && dopo >= scelte.length)
	{
		// Dopo l'ultimo prodotto la bottega si chiude: gli artigiani se ne accorgono da soli.
		this.economiaProduzione.delete(ent);
		this.EconomiaTingiBottega(ent, null);
		this.EconomiaRidisegnaBottega(ent);
		return;
	}
	this.economiaProduzione.set(ent, scelte[dopo % scelte.length]);
	this.EconomiaRidisegnaBottega(ent);
};

/**
 * Una volta al secondo: avanza il lavoro degli artigiani che sono fermi presso la loro officina.
 */
Barter.prototype.EconomiaLavoraOfficine = function(giocatore)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!this.economiaUnita)
		return;
	this.EconomiaRiordinaMagazzini(giocatore);
	if (this.economiaSecondo % 20 === 0)
		this.EconomiaRidisegnaBotteghe(giocatore);
	for (const [ent, scheda] of this.economiaUnita)
	{
		if (!scheda.officina || Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() !== giocatore)
			continue;
		if (!this.EconomiaOfficinaValida(giocatore, scheda.officina))
		{
			this.EconomiaLasciaOfficina(giocatore, scheda, "the workshop is gone");
			continue;
		}
		if (this.EconomiaCategoria(ent) !== "civile" || scheda.carriera)
		{
			this.EconomiaLasciaOfficina(giocatore, scheda, "has changed trade");
			continue;
		}
		scheda.alLavoro = this.EconomiaAlLavoro(ent, scheda.officina);
		if (!scheda.alLavoro)
			continue;
		// Ogni merce ha il suo tempo di lavoro (gli oggetti di livello alto ne chiedono di piu').
		const secondi = ECONOMIA_MERCI[this.EconomiaProdotto(scheda.officina)].secondi || ECONOMIA_SECONDI_PER_PEZZO;
		scheda.lavoro = Math.min(secondi, (scheda.lavoro || 0) + 1);
		if (scheda.lavoro < secondi)
			continue;
		let scorte = cmpPlayer.GetResourceCounts();
		// Le botteghe guidate dal pilota lasciano da parte le materie per costruire.
		const riserva = this.EconomiaRiservaBottega(giocatore, scheda.officina);
		if (riserva)
		{
			scorte = Object.assign({}, scorte);
			for (const r in riserva)
				scorte[r] -= riserva[r];
		}
		const merce = this.EconomiaProdotto(scheda.officina, scorte);
		const ricetta = ECONOMIA_MERCI[merce].ricetta;
		if (Object.keys(ricetta).some(risorsa => scorte[risorsa] < ricetta[risorsa]))
		{
			// Il pezzo resta in attesa; si avvisa al massimo una volta al giorno.
			const dati = this.EconomiaMagazzinoMerci(giocatore);
			if (riserva)
				continue;
			if (dati.avviso === undefined || this.economiaSecondo - dati.avviso >= 60)
			{
				dati.avviso = this.economiaSecondo;
				this.EconomiaAvviso(giocatore, "Workshops idle: raw material missing for " + merce + ".");
			}
			continue;
		}
		for (const risorsa in ricetta)
			cmpPlayer.AddResource(risorsa, -ricetta[risorsa]);
		const dati = this.EconomiaMagazzinoMerci(giocatore);
		this.EconomiaMuoviMerce(giocatore, this.EconomiaChiaveMagazzino(giocatore, scheda.officina), merce, 1);
		dati.prodotte[merce] = (dati.prodotte[merce] || 0) + 1;
		this.EconomiaContaPezzo(scheda.officina, merce);
		scheda.lavoro = 0;
		scheda.pezzi = (scheda.pezzi || 0) + 1;
		const premio = Math.min(ECONOMIA_PAGA_PEZZO, Math.floor(cmpPlayer.GetResourceCounts().denari));
		if (premio > 0)
		{
			this.EconomiaSegna(cmpPlayer, "cottimo", premio);
			cmpPlayer.AddResource("denari", -premio);
			scheda.borsa += premio;
			scheda.cottimo = (scheda.cottimo || 0) + premio;
			scheda.cottimoOggi = (scheda.cottimoOggi || 0) + premio;
		}
	}
};

/** Un artigiano lavora quando e' fermo (senza altri ordini) presso la sua officina. */
Barter.prototype.EconomiaAlLavoro = function(ent, officina)
{
	const qui = Engine.QueryInterface(ent, IID_Position);
	const la = Engine.QueryInterface(officina, IID_Position);
	if (!qui || !qui.IsInWorld() || !la || !la.IsInWorld())
		return false;
	return !!Engine.QueryInterface(ent, IID_UnitAI)?.IsIdle() &&
		qui.GetPosition2D().distanceTo(la.GetPosition2D()) <= ECONOMIA_DISTANZA_LAVORO;
};

Barter.prototype.EconomiaHaMercato = function(giocatore)
{
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore).some(ent =>
		!Engine.QueryInterface(ent, IID_Foundation) && !!Engine.QueryInterface(ent, IID_Market) &&
		Engine.QueryInterface(ent, IID_Identity)?.HasClass("Market"));
};

/**
 * La propria citta' con un mercato che paga di piu' quella merce (con "conMerce", solo tra quelle che
 * ne hanno in magazzino); null se non ce ne sono. Solo lettura.
 */
Barter.prototype.EconomiaMercatoMigliore = function(giocatore, merce, conMerce)
{
	let scelta = null;
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		if (Engine.QueryInterface(ent, IID_Foundation) || !Engine.QueryInterface(ent, IID_Market) ||
			!Engine.QueryInterface(ent, IID_Identity)?.HasClass("Market"))
			continue;
		const citta = this.EconomiaCittaDelMercato(ent);
		if (conMerce && !this.EconomiaScortaMerce(giocatore, citta, merce))
			continue;
		if (scelta === null || this.EconomiaPrezzoCitta(citta, merce) > this.EconomiaPrezzoCitta(scelta, merce))
			scelta = citta;
	}
	return scelta;
};

Barter.prototype.EconomiaPrezzoMerce = function(giocatore, merce)
{
	const citta = this.EconomiaMercatoMigliore(giocatore, merce, false);
	return Math.round(citta === null ? ECONOMIA_MERCI[merce].prezzo : this.EconomiaPrezzoCitta(citta, merce));
};

/** Ordini sulle merci: "vendi" al mercato, oppure "uomini" per aprire o chiudere la vendita ai propri. */
Barter.prototype.EconomiaOrdineMerci = function(giocatore, azione, merce, quanti)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !ECONOMIA_MERCI.hasOwnProperty(merce) && !ECONOMIA_EQUIP.hasOwnProperty(merce) && !ECONOMIA_ABITI.hasOwnProperty(merce))
		return;
	const dati = this.EconomiaMagazzinoMerci(giocatore);
	if (azione === "uomini")
	{
		dati.aiMiei[merce] = !dati.aiMiei[merce];
		return;
	}
	if (azione !== "vendi" || quanti !== 1 && quanti !== 5)
		return;
	if (!this.EconomiaHaMercato(giocatore))
		return this.EconomiaAvviso(giocatore, "You need a market to sell goods.");
	this.EconomiaAggiornaCitta();
	let incasso = 0;
	// Si vende dalla citta' con un mercato che paga di piu' tra quelle che hanno il pezzo.
	for (let i = 0; i < quanti; ++i)
	{
		const citta = this.EconomiaMercatoMigliore(giocatore, merce, true);
		if (citta === null)
			break;
		const prezzo = Math.round(this.EconomiaPrezzoCitta(citta, merce));
		this.EconomiaMuoviMerce(giocatore, citta, merce, -1);
		this.EconomiaMuoviPrezzo(citta, merce, 1, -1);
		incasso += this.EconomiaIncassaVendita(cmpPlayer, merce, citta, 1, prezzo, "merci");
	}
	if (!incasso)
		return this.EconomiaAvviso(giocatore, "No city with a market has this good in storage.");
};

/**
 * Il giorno di una persona: finisce cio' che aveva comprato e, se il giocatore lo permette,
 * compra di nuovo dalle merci del magazzino con la sua borsa.
 */
Barter.prototype.EconomiaGiornoMerci = function(cmpPlayer, ent, categoria, scheda)
{
	if (!scheda.merci)
		scheda.merci = {};
	for (const merce in scheda.merci)
		if (--scheda.merci[merce] <= 0)
			delete scheda.merci[merce];

	if (this.ECONOMIA_CATEGORIE[categoria].paga)
	{
		const giocatore = cmpPlayer.GetPlayerID();
		const dati = this.EconomiaMagazzinoMerci(giocatore);
		// Si compra e si ripara solo dentro il confine di una propria citta', dal suo magazzino.
		const citta = this.EconomiaChiaveMagazzino(giocatore, ent);
		const adatte = citta ? ["pane"] : [];
		if (categoria === "civile")
			adatte.push("attrezzi");
		// Merci di consumo: si comprano solo quando servono (scontento, ferito) o, per quelle da indossare, se c'e' denaro.
		if (citta)
		{
			const cmpHealth = Engine.QueryInterface(ent, IID_Health);
			const scontento = this.EconomiaUmoreValore(scheda) < ECONOMIA_UMORE_SOGLIA_MERCI;
			const ferito = !!cmpHealth && cmpHealth.GetHitpoints() < cmpHealth.GetMaxHitpoints() * 0.6;
			for (const merce of ["medicine", "vino", "ceramiche"])
			{
				const uso = ECONOMIA_MERCI[merce].uso;
				if (uso === "scontento" && scontento || uso === "ferito" && ferito || uso === "sempre")
					adatte.push(merce);
			}
		}
		for (const merce of adatte)
		{
			const regole = ECONOMIA_MERCI[merce];
			if (scheda.merci[merce])
				continue;
			const lusso = regole.uso === "sempre" ? ECONOMIA_RISERVA_LUSSO : 0;
			// Gli attrezzi si comprano una volta sola; poi basta una piccola riparazione ogni tanto.
			if (regole.riparazione && scheda.posseduti && scheda.posseduti[merce])
			{
				if (scheda.borsa < regole.riparazione + ECONOMIA_RISERVA_ACQUISTI)
					continue;
				scheda.borsa -= regole.riparazione;
				this.EconomiaSegna(cmpPlayer, "merci", regole.riparazione);
				cmpPlayer.AddResource("denari", regole.riparazione);
				scheda.merci[merce] = regole.durata;
				continue;
			}
			// Il prezzo e' quello della citta' (che sale se la merce scarseggia), con lo sconto ai propri uomini.
			const prezzo = Math.max(1, Math.round(this.EconomiaPrezzoCitta(citta, merce) * regole.interno / regole.prezzo));
			if (!dati.aiMiei[merce] || this.EconomiaScortaMerce(giocatore, citta, merce) < 1 ||
				scheda.borsa < prezzo + ECONOMIA_RISERVA_ACQUISTI + lusso)
				continue;
			this.EconomiaMuoviMerce(giocatore, citta, merce, -1);
			this.EconomiaMuoviPrezzo(citta, merce, 1, 1);
			scheda.borsa -= prezzo;
			this.EconomiaSegna(cmpPlayer, "merci", prezzo);
			cmpPlayer.AddResource("denari", prezzo);
			if (regole.cura)
			{
				// La medicina si usa subito: cura una parte dei punti vita.
				const cmpSalute = Engine.QueryInterface(ent, IID_Health);
				if (cmpSalute)
					cmpSalute.Increase(Math.ceil(cmpSalute.GetMaxHitpoints() * regole.cura));
				continue;
			}
			scheda.merci[merce] = regole.durata;
			if (regole.riparazione)
			{
				if (!scheda.posseduti)
					scheda.posseduti = {};
				scheda.posseduti[merce] = true;
			}
		}
		// Vestiti e gioielli: chi non ne indossa compra il livello piu' alto che c'e' e che puo' pagare,
		// tenendo da parte la riserva.
		if (citta)
			for (const serie in ECONOMIA_ABITI)
			{
				if (!dati.aiMiei[serie] || ECONOMIA_ABITI[serie].livelli.some((l, i) => scheda.merci[serie + (i + 1)]))
					continue;
				for (let livello = 4; livello >= 1; --livello)
				{
					const merce = serie + livello;
					const regole = ECONOMIA_MERCI[merce];
					const prezzo = Math.max(1, Math.round(this.EconomiaPrezzoCitta(citta, merce) * regole.interno / regole.prezzo));
					if (this.EconomiaScortaMerce(giocatore, citta, merce) < 1 ||
						scheda.borsa < prezzo + ECONOMIA_RISERVA_ACQUISTI + ECONOMIA_RISERVA_LUSSO)
						continue;
					this.EconomiaMuoviMerce(giocatore, citta, merce, -1);
					this.EconomiaMuoviPrezzo(citta, merce, 1, 1);
					scheda.borsa -= prezzo;
					this.EconomiaSegna(cmpPlayer, "merci", prezzo);
					cmpPlayer.AddResource("denari", prezzo);
					scheda.merci[merce] = regole.durata;
					break;
				}
			}
	}
	this.EconomiaAcquistiEquip(cmpPlayer, ent, categoria, scheda);
	this.EconomiaEffettiMerci(ent, scheda);
};

Barter.prototype.EconomiaEffettiMerci = function(ent, scheda)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	const danni = [];
	for (const tipo of ["Melee", "Ranged"])
		for (const danno of ["Hack", "Pierce", "Crush"])
			danni.push("Attack/" + tipo + "/Damage/" + danno);
	for (const [merce, nome, percorsi, fattore] of [
		["attrezzi", "EconomiaAttrezzi", ["ResourceGatherer/BaseSpeed", "Builder/Rate"], ECONOMIA_BONUS_ATTREZZI],
		["armi", "EconomiaArmi", danni, ECONOMIA_BONUS_ARMI]])
	{
		// Le vecchie "armi" non esistono piu' (ci sono spade, scudi e archi): si toglie l'effetto rimasto.
		const attivo = merce !== "armi" && !!(scheda.merci && scheda.merci[merce]);
		const presente = cmpModifiersManager.HasAnyModifier(nome, ent);
		if (attivo && !presente)
		{
			const modifiche = {};
			for (const percorso of percorsi)
				modifiche[percorso] = [{ "affects": ["Unit"], "multiply": fattore }];
			cmpModifiersManager.AddModifiers(nome, modifiche, ent);
		}
		else if (!attivo && presente)
			cmpModifiersManager.RemoveAllModifiers(nome, ent);
	}
};

/** Quanto le merci e il mestiere pesano sull'umore. */
Barter.prototype.EconomiaMotiviMerci = function(scheda)
{
	const motivi = [];
	if (scheda.merci && scheda.merci.pane)
		motivi.push(["fresh bread", ECONOMIA_UMORE_PANE]);
	for (const merce in ECONOMIA_MERCI)
		if (ECONOMIA_MERCI[merce].umore && scheda.merci && scheda.merci[merce])
			motivi.push([ECONOMIA_MERCI[merce].nome.toLowerCase(), ECONOMIA_MERCI[merce].umore]);
	if (scheda.officina)
		motivi.push(["has a shop", 5]);
	return motivi;
};

/** Dati di una persona per l'interfaccia. Solo lettura. */
Barter.prototype.EconomiaArtigiano = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const officina = scheda && scheda.officina;
	return {
		"artigiano": officina ? {
			"merce": this.EconomiaProdotto(officina),
			"alLavoro": !!scheda.alLavoro,
			"pezzi": scheda.pezzi || 0
		} : null,
		"puoArtigiano": this.EconomiaPuoArtigiano(ent),
		"cose": scheda && scheda.merci ? Object.keys(scheda.merci) : []
	};
};

/** Dati di un edificio per l'interfaccia. Solo lettura. */
Barter.prototype.EconomiaStatoOfficina = function(ent)
{
	const tipo = this.EconomiaTipoOfficina(ent);
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	if (!cmpOwnership || cmpOwnership.GetOwner() <= 0)
		return null;
	if (!tipo)
	{
		const apribile = this.EconomiaApribile(ent);
		return apribile && ECONOMIA_GRUPPI[apribile].length ? { "apribile": apribile, "scelte": this.EconomiaScelteBottega(apribile) } : null;
	}
	const merce = this.EconomiaProdotto(ent);
	const gruppo = this.EconomiaGruppoBottega(ent);
	const serie = serieDi(gruppo);
	const pesi = this.EconomiaPesiBottega(ent);
	const somma = pesi ? pesi.reduce((a, b) => a + b, 0) : 0;
	const artigiani = this.EconomiaArtigiani(ent);
	return {
		"merce": merce,
		"gruppo": gruppo,
		"scelte": this.EconomiaScelteBottega(tipo),
		"icona": ECONOMIA_ICONA_GRUPPO[gruppo] || gruppo,
		"nomeGruppo": serie ? serie.plurale : (ECONOMIA_MERCI[gruppo].nome || gruppo),
		"livelli": serie ? serie.livelli.map((l, i) => ({ "nome": l.nome, "peso": pesi[i], "percento": somma ? Math.round(pesi[i] * 100 / somma) : 0,
			"ricetta": l.ricetta, "secondi": l.secondi })) : null,
		"nomeMerce": ECONOMIA_MERCI[merce].nome || merce,
		"secondi": ECONOMIA_MERCI[merce].secondi || ECONOMIA_SECONDI_PER_PEZZO,
		"ricetta": ECONOMIA_MERCI[merce].ricetta,
		"puoCambiare": ECONOMIA_GRUPPI[tipo].length > 1 || ECONOMIA_BOTTEGHE_APRIBILI.includes(tipo),
		"chiudibile": ECONOMIA_BOTTEGHE_APRIBILI.includes(tipo),
		"ultimo": ECONOMIA_GRUPPI[tipo].indexOf(gruppo) === ECONOMIA_GRUPPI[tipo].length - 1,
		"artigiani": artigiani.length,
		"alLavoro": artigiani.filter(u => this.economiaUnita.get(u).alLavoro).length,
		"massimo": ECONOMIA_ARTIGIANI_PER_OFFICINA
	};
};

/** Pezzi di una merce in ogni citta' che ne ha, con il nome della citta'. Solo lettura. */
Barter.prototype.EconomiaMerceInCitta = function(giocatore, merce)
{
	const magazzini = this.EconomiaMagazziniLettura(giocatore);
	const elenco = [];
	for (const chiave in magazzini)
		if (magazzini[chiave][merce] > 0)
		{
			const citta = this.economiaCitta && this.economiaCitta.get(+chiave);
			elenco.push({ "nome": citta ? citta.nome : "without a city", "pezzi": magazzini[chiave][merce] });
		}
	return elenco;
};

/** Dati per la finestra delle merci. Solo lettura. */
Barter.prototype.EconomiaStatoMerci = function(giocatore)
{
	if (giocatore <= 0)
		return null;
	const viaggio = this.EconomiaInViaggio(giocatore).totale;
	const dati = this.economiaMerci && this.economiaMerci.get(giocatore);
	const inUso = {};
	if (this.economiaUnita)
		for (const [ent, scheda] of this.economiaUnita)
			if (scheda.merci && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
				for (const merce in scheda.merci)
					inUso[merce] = (inUso[merce] || 0) + 1;
	const merci = {};
	for (const merce in ECONOMIA_MERCI)
		merci[merce] = {
			"scorta": this.EconomiaScortaMerce(giocatore, null, merce),
			"perCitta": this.EconomiaMerceInCitta(giocatore, merce),
			"prodotte": dati ? dati.prodotte[merce] : 0,
			"prezzo": this.EconomiaPrezzoMerce(giocatore, merce),
			"inViaggio": viaggio[merce] || 0,
			"inUso": inUso[merce] || 0,
			"pieno": ECONOMIA_MERCI[merce].prezzo,
			"interno": ECONOMIA_MERCI[merce].interno,
			"durata": ECONOMIA_MERCI[merce].durata,
			"riparazione": ECONOMIA_MERCI[merce].riparazione || 0,
			"uso": ECONOMIA_MERCI[merce].uso || "",
			"umore": ECONOMIA_MERCI[merce].umore || 0,
			"ricetta": ECONOMIA_MERCI[merce].ricetta,
			"aiMiei": !!dati && dati.aiMiei[merce]
		};
	// Spade, scudi e archi: un contatore per tipo, con i livelli dentro.
	const magazzini = this.EconomiaMagazziniLettura(giocatore);
	const serie = Object.assign({}, ECONOMIA_EQUIP, ECONOMIA_ABITI);
	for (const tipo in serie)
	{
		const livelli = serie[tipo].livelli;
		const somma = campo => livelli.reduce((n, l, i) => n + merci[tipo + (i + 1)][campo], 0);
		const perCitta = [];
		for (const chiave in magazzini)
		{
			const parti = [];
			let pezzi = 0;
			livelli.forEach((l, i) =>
			{
				const q = magazzini[chiave][tipo + (i + 1)] || 0;
				pezzi += q;
				if (q)
					parti.push(q + " " + l.nome);
			});
			if (pezzi)
			{
				const citta = this.economiaCitta && this.economiaCitta.get(+chiave);
				perCitta.push({ "nome": citta ? citta.nome : "without a city", "pezzi": pezzi, "dettaglio": parti.join(", ") });
			}
		}
		let inUsoTipo = 0;
		if (this.economiaUnita)
			for (const [ent, scheda] of this.economiaUnita)
				if ((ECONOMIA_ABITI[tipo] ? livelli.some((l, i) => scheda.merci && scheda.merci[tipo + (i + 1)]) : scheda[tipo] > 0) &&
					Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
					++inUsoTipo;
		merci[tipo] = {
			"equip": true,
			"nome": serie[tipo].plurale,
			"scorta": somma("scorta"),
			"perCitta": perCitta,
			"livelli": livelli.map((l, i) => ({ "nome": l.nome, "pezzi": merci[tipo + (i + 1)].scorta, "prezzo": merci[tipo + (i + 1)].prezzo,
				"ricetta": l.ricetta, "manutenzione": l.manutenzione || 0, "umore": l.umore || 0, "durata": l.durata || 0, "secondi": l.secondi })),
			"uso": ECONOMIA_ABITI[tipo] ? "sempre" : "",
			"prodotte": somma("prodotte"),
			"prezzo": merci[tipo + "1"].prezzo,
			"inViaggio": somma("inViaggio"),
			"inUso": inUsoTipo,
			"aiMiei": !!dati && !!dati.aiMiei[tipo]
		};
	}
	let artigiani = 0;
	let alLavoro = 0;
	const perMerce = {};
	if (this.economiaUnita)
		for (const [ent, scheda] of this.economiaUnita)
			if (scheda.officina && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
			{
				++artigiani;
				alLavoro += scheda.alLavoro ? 1 : 0;
				const prodotto = this.EconomiaProdotto(scheda.officina);
				if (prodotto)
				{
					const gruppo = this.EconomiaGruppoArticolo(prodotto);
					perMerce[gruppo] = (perMerce[gruppo] || 0) + 1;
				}
			}
	return { "merci": merci, "perMerce": perMerce, "lavoroAuto": this.EconomiaLavoroAutoAcceso(giocatore), "artigiani": artigiani, "alLavoro": alLavoro, "mercato": this.EconomiaHaMercato(giocatore) };
};
