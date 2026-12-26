// Mod economia, citta' e commercio: ogni citta' (il territorio di un centro civico; un mercato o
// porto fuori da ogni citta' fa citta' a se') ha i suoi prezzi e il suo magazzino di merci, legati
// a cio' che c'e' dentro il confine. I mercanti, a ogni arrivo, vendono il carico e ne prendono
// un altro scegliendo cio' che conviene nella citta' verso cui partono.

const ECONOMIA_CITTA_RAGGIO = 80;            // metri attorno a un mercato che non sta in nessuna citta'
const ECONOMIA_RISERVA_CITTA = 3;            // pezzi per merce che la citta' tiene per i suoi uomini
const ECONOMIA_SCORTA_PESO = 0.1;            // quanto un pezzo in magazzino abbassa il prezzo
const ECONOMIA_CITTA_OGNI = 10;              // secondi tra due ricalcoli
const ECONOMIA_CITTA_PREZZO_MIN = 0.5;       // rispetto al prezzo base
const ECONOMIA_CITTA_PREZZO_MAX = 2;
const ECONOMIA_CITTA_PRESSIONE_MIN = 0.5;
const ECONOMIA_CITTA_PRESSIONE_MAX = 1.5;
const ECONOMIA_CITTA_RITORNO = 0.2;          // ogni giorno la pressione torna verso il normale
const ECONOMIA_CITTA_GUERRA = 3;             // soldati nemici vicini che fanno "guerra"
const ECONOMIA_CITTA_NOMI = ["Eleusi", "Maratona", "Megara", "Corinto", "Tebe", "Argo", "Delfi", "Olimpia",
	"Calcide", "Egina", "Nemea", "Platea", "Tegea", "Pilo", "Sicione", "Eretria"];

const ECONOMIA_CARICO_RISORSA = 50;          // unita' di materia prima in un viaggio
const ECONOMIA_CARICO_MERCE = 3;             // pezzi in un viaggio
const ECONOMIA_CARICO_MINIMO = 10;           // materia prima: meno non vale il viaggio
const ECONOMIA_COMMERCIO_RISERVA_CASSA = 100;
const ECONOMIA_COMMERCIO_RISERVA_SCORTE = 500;
const ECONOMIA_COMMERCIO_SCARSO = 150;       // sotto, il mercante porta a casa cio' che manca
const ECONOMIA_COMMERCIO_MARGINE = 5;        // denari minimi per caricare

// base: denari per unita'; passo: quanto un carico pieno (o un pezzo) muove il prezzo.
const ECONOMIA_ARTICOLI = {
	"food":     { "nome": "cibo",     "base": 1,  "merce": false, "passo": 0.08 },
	"wood":     { "nome": "legna",    "base": 1,  "merce": false, "passo": 0.08 },
	"stone":    { "nome": "pietra",   "base": 1,  "merce": false, "passo": 0.08 },
	"metal":    { "nome": "metallo",  "base": 1,  "merce": false, "passo": 0.08 },
	"pane":     { "nome": "pane",     "base": 14, "merce": true,  "passo": 0.05 },
	"attrezzi": { "nome": "attrezzi", "base": 22, "merce": true,  "passo": 0.05 }
};

/** Aggiunge le merci nuove (spade, scudi, archi: una per livello) a quelle commerciabili. Si puo' ripetere. */
Barter.prototype.EconomiaPreparaArticoli = function()
{
	const merci = this.ECONOMIA_MERCI;
	if (!merci)
		return;
	for (const chiave in merci)
		if (!ECONOMIA_ARTICOLI[chiave])
			ECONOMIA_ARTICOLI[chiave] = { "nome": (merci[chiave].nome || chiave).toLowerCase(), "base": merci[chiave].prezzo, "merce": true, "passo": 0.05 };
};

/** Tutti i mercati e porti finiti dei giocatori. */
Barter.prototype.EconomiaElencoMercati = function()
{
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const numero = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();
	const elenco = [];
	for (let id = 1; id < numero; ++id)
		for (const ent of cmpRangeManager.GetEntitiesByPlayer(id))
			if (Engine.QueryInterface(ent, IID_Market) && !Engine.QueryInterface(ent, IID_Foundation) &&
				Engine.QueryInterface(ent, IID_Position)?.IsInWorld())
				elenco.push(ent);
	return elenco;
};

/** I centri civici finiti di un giocatore (ogni centro e' una citta'). */
Barter.prototype.EconomiaCentri = function(giocatore)
{
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore).filter(ent =>
		!Engine.QueryInterface(ent, IID_Foundation) && !!Engine.QueryInterface(ent, IID_Identity)?.HasClass("CivilCentre") &&
		!!Engine.QueryInterface(ent, IID_Position)?.IsInWorld());
};

/**
 * La citta' (il centro civico) a cui appartiene un punto: il confine e' quello del territorio,
 * e dove un giocatore ha piu' centri vale il piu' vicino. Se si indica un giocatore, il territorio
 * deve essere il suo. null se il punto non e' in nessuna citta'. Solo lettura.
 */
Barter.prototype.EconomiaCittaPunto = function(pos, giocatore, centri)
{
	const cmpTerritoryManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TerritoryManager);
	if (!cmpTerritoryManager || !pos)
		return null;
	const padrone = cmpTerritoryManager.GetOwner(pos.x, pos.y);
	if (padrone <= 0 || giocatore !== undefined && giocatore !== null && padrone !== giocatore)
		return null;
	const elenco = centri ? centri.get(padrone) || [] : this.EconomiaCentri(padrone);
	let scelta = null;
	let distanza = Infinity;
	for (const ent of elenco)
	{
		const d = Engine.QueryInterface(ent, IID_Position).GetPosition2D().distanceTo(pos);
		if (d < distanza)
		{
			scelta = ent;
			distanza = d;
		}
	}
	return scelta;
};

/** La citta' di un mercato o porto: il centro civico del suo territorio, altrimenti il mercato stesso. */
Barter.prototype.EconomiaCittaDelMercato = function(mercato)
{
	const cmpPosition = Engine.QueryInterface(mercato, IID_Position);
	const padrone = Engine.QueryInterface(mercato, IID_Ownership)?.GetOwner();
	const centro = cmpPosition && cmpPosition.IsInWorld() && padrone > 0 ?
		this.EconomiaCittaPunto(cmpPosition.GetPosition2D(), padrone) : null;
	return centro !== null ? centro : mercato;
};

/** Guarda cosa c'e' dentro il confine di ogni citta' e ne ricava i prezzi. */
Barter.prototype.EconomiaAggiornaCitta = function()
{
	this.EconomiaPreparaArticoli();
	if (!this.economiaCitta)
		this.economiaCitta = new Map();
	const numeroGiocatori = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();
	const centri = new Map();
	for (let id = 1; id < numeroGiocatori; ++id)
		centri.set(id, this.EconomiaCentri(id));
	// Le citta' sono i centri civici; un mercato o porto fuori dal territorio di un suo centro fa citta' a se'.
	const chiavi = [];
	for (const elenco of centri.values())
		chiavi.push(...elenco);
	const isolati = [];
	for (const mercato of this.EconomiaElencoMercati())
		if (this.EconomiaCittaDelMercato(mercato) === mercato)
		{
			chiavi.push(mercato);
			isolati.push(mercato);
		}
	for (const ent of this.economiaCitta.keys())
		if (chiavi.indexOf(ent) === -1)
			this.economiaCitta.delete(ent);
	if (!chiavi.length)
		return;

	const piazze = chiavi.map(ent => ({
		"ent": ent,
		"qui": Engine.QueryInterface(ent, IID_Position).GetPosition2D(),
		"padrone": Engine.QueryInterface(ent, IID_Ownership).GetOwner(),
		"conta": { "persone": 0, "soldati": 0, "nemici": 0, "edifici": 0, "cantieri": 0, "alberi": 0, "cave": 0,
			"miniere": 0, "campi": 0, "selvaggina": 0, "fucine": 0, "pane": 0, "attrezzi": 0, "armi": 0 }
	}));
	// Un contatore di artigiani per ogni merce (la somma di quelle d'armamento va anche in "armi", per la finestra).
	for (const piazza of piazze)
		for (const merce in this.ECONOMIA_MERCI)
			if (piazza.conta[merce] === undefined)
				piazza.conta[merce] = 0;
	const perChiave = new Map(piazze.map(p => [p.ent, p]));
	const piazzeIsolate = piazze.filter(p => isolati.indexOf(p.ent) !== -1);

	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const numero = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();
	for (let id = 0; id < numero; ++id)
		for (const ent of cmpRangeManager.GetEntitiesByPlayer(id))
		{
			const cmpPosition = Engine.QueryInterface(ent, IID_Position);
			if (!cmpPosition || !cmpPosition.IsInWorld())
				continue;
			const cmpSupply = Engine.QueryInterface(ent, IID_ResourceSupply);
			const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
			if (!cmpSupply && (!id || !cmpIdentity))
				continue;
			const qui = cmpPosition.GetPosition2D();
			const vicine = piazze.filter(p => p.qui.distanceTo(qui) <= ECONOMIA_CITTA_RAGGIO);
			if (!vicine.length)
				continue;
			const cantiere = !!Engine.QueryInterface(ent, IID_Foundation);
			let risorsa = null;
			if (cmpSupply && !cantiere)
			{
				const tipo = cmpSupply.GetType();
				risorsa = tipo.generic === "wood" ? "alberi" : tipo.generic === "stone" ? "cave" :
					tipo.generic === "metal" ? "miniere" : tipo.generic === "food" ? (tipo.specific === "grain" ? "campi" : "selvaggina") : null;
			}
			const umano = !!cmpIdentity && cmpIdentity.HasClass("Human");
			const soldato = !!cmpIdentity && (cmpIdentity.HasClass("Soldier") || cmpIdentity.HasClass("Siege"));
			const struttura = !!cmpIdentity && cmpIdentity.HasClass("Structure");
			let produce = null;
			let artigiani = 0;
			if (id && this.EconomiaTipoOfficina(ent))
			{
				produce = this.EconomiaProdotto(ent);
				artigiani = this.EconomiaArtigiani(ent).length;
			}
			for (const piazza of vicine)
			{
				const conta = piazza.conta;
				if (risorsa)
					++conta[risorsa];
				if (!id)
					continue;
				if (QueryPlayerIDInterface(piazza.padrone, IID_Diplomacy).IsEnemy(id))
				{
					if (soldato)
						++conta.nemici;
					continue;
				}
				if (umano)
					++conta.persone;
				if (umano && soldato)
					++conta.soldati;
				if (cantiere)
					++conta.cantieri;
				else if (struttura)
					++conta.edifici;
				if (cmpIdentity?.HasClass("Forge") && !cantiere)
					++conta.fucine;
				if (produce)
				{
					conta[produce] += artigiani;
					if (this.ECONOMIA_MERCI[produce].tipo)
						conta.armi += artigiani;
				}
			}
		}

	for (const piazza of piazze)
	{
		let dati = this.economiaCitta.get(piazza.ent);
		if (!dati)
		{
			const n = this.economiaNumeroCitta || 0;
			this.economiaNumeroCitta = n + 1;
			dati = {
				"nome": ECONOMIA_CITTA_NOMI[n % ECONOMIA_CITTA_NOMI.length] +
					(n >= ECONOMIA_CITTA_NOMI.length ? " " + (1 + Math.floor(n / ECONOMIA_CITTA_NOMI.length)) : ""),
				"pressione": {}
			};
			for (const articolo in ECONOMIA_ARTICOLI)
				dati.pressione[articolo] = 1;
			this.economiaCitta.set(piazza.ent, dati);
		}
		for (const articolo in ECONOMIA_ARTICOLI)
			if (dati.pressione[articolo] === undefined)
				dati.pressione[articolo] = 1;
		dati.guerra = piazza.conta.nemici >= ECONOMIA_CITTA_GUERRA;
		piazza.conta.stock = {};
		for (const merce in this.ECONOMIA_MERCI)
			piazza.conta.stock[merce] = piazza.padrone > 0 ? this.EconomiaScortaMerce(piazza.padrone, piazza.ent, merce) : 0;
		dati.conta = piazza.conta;
		dati.fattore = this.EconomiaFattoriCitta(piazza.conta, dati.guerra);
	}
};

/** Prezzo di una citta' rispetto al normale: tanta richiesta alza, tanta offerta abbassa. */
Barter.prototype.EconomiaFattoriCitta = function(c, guerra)
{
	const civili = c.persone - c.soldati;
	const quadro = {
		//          offerta                          richiesta
		"food":     [c.campi / 3 + c.selvaggina / 10, c.persone / 25 + (guerra ? 0.8 : 0)],
		"wood":     [c.alberi / 30,                   c.persone / 80 + c.cantieri * 0.3 + c.edifici / 25],
		"stone":    [c.cave * 0.7,                    c.cantieri * 0.3 + c.edifici / 15],
		"metal":    [c.miniere * 0.7,                 c.soldati / 20 + c.fucine * 0.4],
		"pane":     [c.pane * 0.4 + c.stock.pane * ECONOMIA_SCORTA_PESO,         c.persone / 25 + (guerra ? 0.5 : 0)],
		"attrezzi": [c.attrezzi * 0.4 + c.stock.attrezzi * ECONOMIA_SCORTA_PESO, civili / 15 + c.cantieri * 0.3],
	};
	// Vino, ceramiche, medicine, vestiti, gioielli: la richiesta segue la popolazione (le medicine anche la guerra).
	for (const [merce, per, guerraExtra] of [["vino", 40, 0], ["ceramiche", 60, 0], ["medicine", 50, 0.6]])
		quadro[merce] = [(c[merce] || 0) * 0.4 + (c.stock[merce] || 0) * ECONOMIA_SCORTA_PESO, c.persone / per + (guerra ? guerraExtra : 0)];
	// Vestiti e gioielli: piu' alto il livello, meno la richiesta.
	for (const merce in this.ECONOMIA_MERCI)
		if (this.ECONOMIA_MERCI[merce].serie)
			quadro[merce] = [(c[merce] || 0) * 0.4 + (c.stock[merce] || 0) * ECONOMIA_SCORTA_PESO,
				c.persone / this.ECONOMIA_ABITI[this.ECONOMIA_MERCI[merce].serie].richiesta / this.ECONOMIA_MERCI[merce].livello];
	// Spade, scudi e archi: piu' alto il livello, meno la richiesta.
	for (const merce in this.ECONOMIA_MERCI)
		if (this.ECONOMIA_MERCI[merce].tipo)
			quadro[merce] = [(c[merce] || 0) * 0.4 + (c.stock[merce] || 0) * ECONOMIA_SCORTA_PESO,
				(c.soldati / 12 + (guerra ? 1 : 0)) / this.ECONOMIA_MERCI[merce].livello];
	const fattori = {};
	for (const articolo in quadro)
	{
		const [offerta, richiesta] = quadro[articolo].map(v => Math.min(2, v));
		fattori[articolo] = Math.max(ECONOMIA_CITTA_PREZZO_MIN,
			Math.min(ECONOMIA_CITTA_PREZZO_MAX, (1 + richiesta) / (1 + offerta)));
	}
	return fattori;
};

/** Denari per un'unita' (materia prima) o per un pezzo (merce) in quella citta'. Solo lettura. */
Barter.prototype.EconomiaPrezzoCitta = function(mercato, articolo)
{
	this.EconomiaPreparaArticoli();
	const dati = this.economiaCitta && this.economiaCitta.get(mercato);
	const base = ECONOMIA_ARTICOLI[articolo].base;
	// Un articolo nuovo in una citta' di una vecchia partita non ha ancora fattore ne' pressione: vale 1.
	return dati ? base * (dati.fattore[articolo] || 1) * (dati.pressione[articolo] || 1) : base;
};

/** Comprare alza il prezzo di quella citta' (verso 1), vendere lo abbassa (verso -1). */
Barter.prototype.EconomiaMuoviPrezzo = function(mercato, articolo, quanti, verso)
{
	this.EconomiaPreparaArticoli();
	const dati = this.economiaCitta && this.economiaCitta.get(mercato);
	if (!dati)
		return;
	if (dati.pressione[articolo] === undefined)
		dati.pressione[articolo] = 1;
	const regole = ECONOMIA_ARTICOLI[articolo];
	const carichi = regole.merce ? quanti : quanti / ECONOMIA_CARICO_RISORSA;
	dati.pressione[articolo] = Math.max(ECONOMIA_CITTA_PRESSIONE_MIN,
		Math.min(ECONOMIA_CITTA_PRESSIONE_MAX, dati.pressione[articolo] + verso * regole.passo * carichi));
};

Barter.prototype.EconomiaCittaNuovoGiorno = function()
{
	this.EconomiaMemoriaNuovoGiorno();
	if (this.economiaCitta)
		for (const dati of this.economiaCitta.values())
			for (const articolo in dati.pressione)
			{
				const scarto = dati.pressione[articolo] - 1;
				dati.pressione[articolo] = 1 + Math.sign(scarto) * Math.max(0, Math.abs(scarto) - ECONOMIA_CITTA_RITORNO);
			}
};

/** Il mercato vero dietro un'eventuale copia nella nebbia di guerra. */
Barter.prototype.EconomiaMercatoVero = function(ent)
{
	const cmpMirage = Engine.QueryInterface(ent, IID_Mirage);
	return cmpMirage ? cmpMirage.parent : ent;
};

/** Le materie prime sono di tutto il giocatore; le merci sono quelle della citta' indicata. */
Barter.prototype.EconomiaScorta = function(cmpPlayer, articolo, citta)
{
	this.EconomiaPreparaArticoli();
	return ECONOMIA_ARTICOLI[articolo].merce ?
		this.EconomiaScortaMerce(cmpPlayer.GetPlayerID(), citta, articolo) :
		Math.floor(cmpPlayer.GetResourceCounts()[articolo]);
};

Barter.prototype.EconomiaMuoviScorta = function(cmpPlayer, articolo, quanti, citta)
{
	this.EconomiaPreparaArticoli();
	if (ECONOMIA_ARTICOLI[articolo].merce)
		this.EconomiaMuoviMerce(cmpPlayer.GetPlayerID(), citta, articolo, quanti);
	else
		cmpPlayer.AddResource(articolo, quanti);
};

Barter.prototype.EconomiaAffare = function(giocatore, testo)
{
	if (!this.economiaAffari)
		this.economiaAffari = new Map();
	const elenco = this.economiaAffari.get(giocatore) || [];
	elenco.unshift(testo);
	this.economiaAffari.set(giocatore, elenco.slice(0, 6));
};

/** Un mercante e' arrivato a un mercato e sta per ripartire verso un altro. */
Barter.prototype.EconomiaMercanteArriva = function(ent, arrivo, partenza)
{
	this.EconomiaPreparaArticoli();
	const cmpPlayer = QueryOwnerInterface(ent, IID_Player);
	const categoria = this.EconomiaCategoria(ent);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !categoria || !this.ECONOMIA_CATEGORIE[categoria].paga)
		return;
	const qui = this.EconomiaCittaDelMercato(this.EconomiaMercatoVero(arrivo));
	const la = this.EconomiaCittaDelMercato(this.EconomiaMercatoVero(partenza));
	if (!this.economiaCitta || !this.economiaCitta.has(qui) || !this.economiaCitta.has(la))
		this.EconomiaAggiornaCitta();
	if (!this.economiaCitta.has(qui) || !this.economiaCitta.has(la))
		return;
	const scheda = this.EconomiaScheda(cmpPlayer, ent, categoria);
	this.EconomiaScarica(cmpPlayer, ent, scheda, qui);
	// Se a fine giro cambia rotta, il carico lo prende arrivando al primo mercato di quella nuova.
	if (!this.EconomiaRottaFineGiro(ent, arrivo) && !scheda.carico)
		this.EconomiaCarica(cmpPlayer, scheda, qui, la);
	this.EconomiaMostraCarico(ent, scheda);
};

/** Mostra sul carretto il carico (variante del modello: sacchi, ceste, anfore...) o lo toglie. I modelli senza il punto di
 *  attacco ignorano la variante, quindi non succede niente. */
Barter.prototype.EconomiaMostraCarico = function(ent, scheda)
{
	const variante = scheda.carico ? "economia_carico_" + this.EconomiaGruppoArticolo(scheda.carico.articolo) : "economia_senzacarico";
	if (scheda.caricoVisto === variante)
		return;
	scheda.caricoVisto = variante;
	Engine.QueryInterface(ent, IID_Visual)?.SetVariant("economiaCarico", variante);
};

Barter.prototype.EconomiaScarica = function(cmpPlayer, ent, scheda, qui)
{
	const carico = scheda.carico;
	if (!carico)
		return;
	delete scheda.carico;
	const giocatore = cmpPlayer.GetPlayerID();
	const nome = this.economiaCitta.get(qui).nome;
	const articolo = ECONOMIA_ARTICOLI[carico.articolo];
	const mio = Engine.QueryInterface(qui, IID_Ownership).GetOwner() === giocatore;
	// Una materia prima di rifornimento va nelle scorte; una merce portata in una propria citta' ne riempie il magazzino
	// (e' questo che riequilibra le citta'). Non si paga nulla in piu': i denari li ha gia' spesi chi l'ha caricata.
	if (mio && (carico.rifornimento || articolo.merce))
	{
		this.EconomiaMuoviScorta(cmpPlayer, carico.articolo, carico.quanti, qui);
		this.EconomiaAffare(giocatore, scheda.nome + " brings to " + nome + " " + carico.quanti + " " + articolo.nome +
			(carico.speso ? " (paid " + carico.speso + ")." : " (from another of your cities)."));
		return;
	}
	const ricavo = Math.round(this.EconomiaPrezzoCitta(qui, carico.articolo) * carico.quanti);
	this.EconomiaMuoviPrezzo(qui, carico.articolo, carico.quanti, -1);
	const guadagno = ricavo - (carico.speso || carico.valore);
	// Il registro va aperto prima di muovere i denari.
	this.EconomiaSegna(cmpPlayer, "commercio", ricavo);
	cmpPlayer.AddResource("denari", ricavo);
	if (guadagno > 0)
	{
		this.EconomiaBanco(cmpPlayer, guadagno);
		this.EconomiaPremioViaggio(cmpPlayer, ent, guadagno);
	}
	this.EconomiaAffare(giocatore, scheda.nome + " sells to " + nome + " " + carico.quanti + " " + articolo.nome +
		" for " + ricavo + (carico.speso ? " (spent " + carico.speso + ")." : " (from your storage)."));
};

/** Quanti pezzi o unita' di un articolo la cassa puo' comprare in una citta' (un carico al massimo). */
Barter.prototype.EconomiaQuantiComprabili = function(cmpPlayer, qui)
{
	const denari = Math.floor(cmpPlayer.GetResourceCounts().denari) - ECONOMIA_COMMERCIO_RISERVA_CASSA;
	return articolo =>
	{
		const merce = ECONOMIA_ARTICOLI[articolo].merce;
		const quanti = Math.min(merce ? ECONOMIA_CARICO_MERCE : ECONOMIA_CARICO_RISORSA,
			Math.max(0, Math.floor(denari / this.EconomiaPrezzoCitta(qui, articolo))));
		return quanti >= (merce ? 1 : ECONOMIA_CARICO_MINIMO) ? quanti : 0;
	};
};

/** L'affare piu' ricco da qui a la', o null se nessuno vale il viaggio. Solo lettura. */
Barter.prototype.EconomiaAffareMigliore = function(cmpPlayer, qui, la, quantiComprabili)
{
	this.EconomiaPreparaArticoli();
	const mioQui = Engine.QueryInterface(qui, IID_Ownership).GetOwner() === cmpPlayer.GetPlayerID();
	let scelta = null;
	let migliore = ECONOMIA_COMMERCIO_MARGINE;
	for (const articolo in ECONOMIA_ARTICOLI)
	{
		const merce = ECONOMIA_ARTICOLI[articolo].merce;
		const scorta = this.EconomiaScorta(cmpPlayer, articolo, qui);
		const daCasa = mioQui && (merce ? scorta > ECONOMIA_RISERVA_CITTA : scorta >= ECONOMIA_COMMERCIO_RISERVA_SCORTE + ECONOMIA_CARICO_RISORSA);
		// Le merci di una citta' propria non si comprano dal nulla: o ci sono in magazzino o non si caricano.
		const quanti = daCasa ? Math.min(merce ? ECONOMIA_CARICO_MERCE : ECONOMIA_CARICO_RISORSA, merce ? scorta - ECONOMIA_RISERVA_CITTA : scorta) :
			(merce && mioQui ? 0 : quantiComprabili(articolo));
		// Chi sta gia' portando la stessa cosa li' abbassera' il prezzo prima dell'arrivo.
		const atteso = this.EconomiaPrezzoCitta(la, articolo) *
			Math.max(ECONOMIA_CITTA_PRESSIONE_MIN, 1 - ECONOMIA_ARTICOLI[articolo].passo * this.EconomiaCarichiVerso(la, articolo));
		const margine = (atteso - this.EconomiaPrezzoCitta(qui, articolo)) * quanti;
		if (margine < migliore)
			continue;
		migliore = margine;
		scelta = { "articolo": articolo, "quanti": quanti, "rifornimento": false, "magazzino": daCasa, "margine": margine };
	}
	return scelta;
};

/** Sceglie il carico: prima cio' che manca a casa, altrimenti l'affare piu' ricco verso la meta. */
Barter.prototype.EconomiaCarica = function(cmpPlayer, scheda, qui, la)
{
	this.EconomiaPreparaArticoli();
	const giocatore = cmpPlayer.GetPlayerID();
	const mioQui = Engine.QueryInterface(qui, IID_Ownership).GetOwner() === giocatore;
	const mioLa = Engine.QueryInterface(la, IID_Ownership).GetOwner() === giocatore;
	const dati = this.EconomiaMagazzinoMerci(giocatore);
	const quantiComprabili = this.EconomiaQuantiComprabili(cmpPlayer, qui);

	let scelta = null;
	if (mioLa && !mioQui)
	{
		let minimo = 1;
		for (const articolo in ECONOMIA_ARTICOLI)
		{
			const merce = ECONOMIA_ARTICOLI[articolo].merce;
			const soglia = merce ? 1 : ECONOMIA_COMMERCIO_SCARSO;
			const pieno = this.EconomiaScorta(cmpPlayer, articolo, la) / soglia;
			if ((merce && !dati.aiMiei[this.ECONOMIA_MERCI[articolo].tipo || this.ECONOMIA_MERCI[articolo].serie || articolo]) || pieno >= minimo || !quantiComprabili(articolo))
				continue;
			minimo = pieno;
			scelta = { "articolo": articolo, "quanti": quantiComprabili(articolo), "rifornimento": true, "magazzino": false };
		}
	}
	if (!scelta)
		scelta = this.EconomiaAffareMigliore(cmpPlayer, qui, la, quantiComprabili);
	if (!scelta)
		return;

	const valore = Math.round(this.EconomiaPrezzoCitta(qui, scelta.articolo) * scelta.quanti);
	const carico = { "articolo": scelta.articolo, "quanti": scelta.quanti, "rifornimento": scelta.rifornimento,
		"speso": 0, "valore": valore, "verso": la };
	if (scelta.magazzino)
		this.EconomiaMuoviScorta(cmpPlayer, scelta.articolo, -scelta.quanti, qui);
	else
	{
		carico.speso = Math.max(1, valore);
		this.EconomiaSegna(cmpPlayer, "carico", carico.speso);
		cmpPlayer.AddResource("denari", -carico.speso);
		this.EconomiaMuoviPrezzo(qui, scelta.articolo, scelta.quanti, 1);
	}
	scheda.carico = carico;
};

/** Quanto di un articolo sta gia' viaggiando verso una citta', in carichi (materie) o pezzi (merci). */
Barter.prototype.EconomiaCarichiVerso = function(mercato, articolo)
{
	this.EconomiaPreparaArticoli();
	let quanti = 0;
	for (const scheda of this.economiaUnita.values())
		if (scheda.carico && !scheda.carico.rifornimento && scheda.carico.verso === mercato && scheda.carico.articolo === articolo)
			quanti += scheda.carico.quanti;
	return ECONOMIA_ARTICOLI[articolo].merce ? quanti : quanti / ECONOMIA_CARICO_RISORSA;
};

/** Il gruppo di un articolo come lo mostrano le finestre (spada1..4 -> spada, vestiti1..4 -> vestiti, il resto invariato). */
Barter.prototype.EconomiaGruppoArticolo = function(articolo)
{
	const merce = this.ECONOMIA_MERCI && this.ECONOMIA_MERCI[articolo];
	return merce ? (merce.tipo || merce.serie || articolo) : articolo;
};

/** Il carico del mercante selezionato, per la sua scheda. Solo lettura; null se non porta niente. */
Barter.prototype.EconomiaCaricoDati = function(ent)
{
	this.EconomiaPreparaArticoli();
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const carico = scheda && scheda.carico;
	if (!carico || !ECONOMIA_ARTICOLI[carico.articolo])
		return { "carico": null };
	const meta = this.economiaCitta && this.economiaCitta.get(carico.verso);
	return { "carico": { "articolo": carico.articolo, "gruppo": this.EconomiaGruppoArticolo(carico.articolo),
		"nome": ECONOMIA_ARTICOLI[carico.articolo].nome, "quanti": carico.quanti, "valore": carico.valore || 0,
		"speso": carico.speso || 0, "rifornimento": !!carico.rifornimento, "verso": meta ? meta.nome : "" } };
};

/** Quanti pezzi o unita' di ogni articolo stanno viaggiando. Solo lettura. */
Barter.prototype.EconomiaInViaggio = function(giocatore)
{
	this.EconomiaPreparaArticoli();
	const totale = {};
	const righe = [];
	const gruppi = {};
	const elenco = [];
	if (this.economiaUnita)
		for (const [ent, scheda] of this.economiaUnita)
			if (scheda.carico && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
			{
				const carico = scheda.carico;
				totale[carico.articolo] = (totale[carico.articolo] || 0) + carico.quanti;
				const gruppo = this.EconomiaGruppoArticolo(carico.articolo);
				gruppi[gruppo] = (gruppi[gruppo] || 0) + carico.quanti;
				const meta = this.economiaCitta && this.economiaCitta.get(carico.verso);
				elenco.push({ "nome": scheda.nome, "articolo": ECONOMIA_ARTICOLI[carico.articolo].nome, "quanti": carico.quanti,
					"verso": meta ? meta.nome : "", "valore": carico.valore || 0 });
				righe.push(scheda.nome + ": " + carico.quanti + " " + ECONOMIA_ARTICOLI[carico.articolo].nome +
					(meta ? " to " + meta.nome : ""));
			}
	return { "totale": totale, "righe": righe, "gruppi": gruppi, "elenco": elenco };
};

/** Le citta' che il giocatore puo' frequentare (sue e non nemiche). Solo lettura. */
Barter.prototype.EconomiaStatoCitta = function(giocatore)
{
	if (giocatore <= 0)
		return null;
	this.EconomiaPreparaArticoli();
	const citta = [];
	if (this.economiaCitta)
		for (const [ent, dati] of this.economiaCitta)
		{
			const padrone = Engine.QueryInterface(ent, IID_Ownership)?.GetOwner();
			const cmpPosition = Engine.QueryInterface(ent, IID_Position);
			if (!padrone || padrone <= 0 || !cmpPosition || !cmpPosition.IsInWorld() ||
				QueryPlayerIDInterface(giocatore, IID_Diplomacy).IsEnemy(padrone))
				continue;
			const prezzi = {};
			const relativo = {};
			for (const articolo in ECONOMIA_ARTICOLI)
			{
				relativo[articolo] = (dati.fattore[articolo] || 1) * (dati.pressione[articolo] || 1);
				prezzi[articolo] = Math.round(this.EconomiaPrezzoCitta(ent, articolo) *
					(ECONOMIA_ARTICOLI[articolo].merce ? 1 : ECONOMIA_CARICO_RISORSA));
			}
			// La colonna "Armi" della finestra mostra la spada di primo livello.
			prezzi.armi = prezzi.spada1;
			relativo.armi = relativo.spada1;
			const qui = cmpPosition.GetPosition2D();
			const scorte = {};
			for (const merce in this.ECONOMIA_MERCI)
				scorte[merce] = padrone === giocatore ? this.EconomiaScortaMerce(giocatore, ent, merce) : 0;
			scorte.armi = Object.keys(scorte).reduce((n, m) => n + (this.ECONOMIA_MERCI[m].tipo ? scorte[m] : 0), 0);
			// Per la tabella dell'economia: scorta e prezzo di ogni gruppo di merci (i livelli sommati, prezzo del primo).
			const gruppi = {};
			for (const articolo in ECONOMIA_ARTICOLI)
			{
				const g = this.EconomiaGruppoArticolo(articolo);
				if (!gruppi[g])
					gruppi[g] = { "scorta": 0, "prezzo": prezzi[articolo], "relativo": relativo[articolo] };
				gruppi[g].scorta += ECONOMIA_ARTICOLI[articolo].merce && padrone === giocatore ? this.EconomiaScortaMerce(giocatore, ent, articolo) : 0;
			}
			const quote = {};
			if (padrone === giocatore)
				for (const articolo in ECONOMIA_ARTICOLI)
					quote[articolo] = { "compra": this.EconomiaQuotaScambio(ent, articolo, 1, 1, true), "vendi": this.EconomiaQuotaScambio(ent, articolo, 1, -1, true) };
			citta.push({ "ent": ent, "quote": quote, "nome": dati.nome, "mio": padrone === giocatore, "conMercato": padrone === giocatore && this.EconomiaMercatoInCitta(giocatore, ent),
				"scorteArt": padrone === giocatore ? Object.keys(ECONOMIA_ARTICOLI).reduce((o, a) => { o[a] = this.EconomiaScorta(QueryPlayerIDInterface(giocatore), a, ent); return o; }, {}) : {}, "padrone": padrone, "scorte": scorte, "gruppi": gruppi,
				"porto": !Engine.QueryInterface(ent, IID_Identity)?.HasClass("Market") &&
					!Engine.QueryInterface(ent, IID_Identity)?.HasClass("CivilCentre"),
				"prezzi": prezzi, "relativo": relativo, "conta": dati.conta, "guerra": dati.guerra, "x": qui.x, "z": qui.y });
		}
	citta.sort((a, b) => b.mio - a.mio);
	const viaggio = this.EconomiaInViaggio(giocatore);
	return { "citta": citta, "affari": this.economiaAffari && this.economiaAffari.get(giocatore) || [],
		"viaggio": viaggio.righe, "viaggioElenco": viaggio.elenco, "viaggioGruppi": viaggio.gruppi, "articoli": this.EconomiaElencoArticoli(), "venditaMerci": this.EconomiaVenditaMerciStato(giocatore), "mercato": this.EconomiaHaMercato(giocatore), "lavoroAuto": this.EconomiaLavoroAutoAcceso(giocatore), "rotte": this.EconomiaContaRotte(giocatore) };
};

// ---- Compravendita manuale: il giocatore compra e vende da solo, in una sua citta' con un mercato ----
const ECONOMIA_SCAMBIO_MARGINE = 0.1;        // chi compra paga il 10% in piu', chi vende incassa il 10% in meno
const ECONOMIA_SCAMBIO_MAX = 1000;

/** Esiste un mercato (o porto) finito del giocatore dentro questa citta'? Solo lettura. */
Barter.prototype.EconomiaMercatoInCitta = function(giocatore, citta)
{
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore).some(ent =>
		!Engine.QueryInterface(ent, IID_Foundation) && !!Engine.QueryInterface(ent, IID_Market) &&
		!!Engine.QueryInterface(ent, IID_Position)?.IsInWorld() && this.EconomiaCittaDelMercato(ent) === citta);
};

/**
 * Quanto costa (verso +1) o rende (verso -1) comprare o vendere "quanti" pezzi in quella citta'.
 * Il prezzo e' la media tra quello di prima e quello di dopo, cosi' un grosso affare non e' regalato. Solo lettura.
 */
Barter.prototype.EconomiaQuotaScambio = function(citta, articolo, quanti, verso, esatta)
{
	this.EconomiaPreparaArticoli();
	const regole = ECONOMIA_ARTICOLI[articolo];
	const dati = this.economiaCitta && this.economiaCitta.get(citta);
	if (!regole || !dati)
		return 0;
	const prima = dati.pressione[articolo] === undefined ? 1 : dati.pressione[articolo];
	const carichi = regole.merce ? quanti : quanti / ECONOMIA_CARICO_RISORSA;
	const dopo = Math.max(ECONOMIA_CITTA_PRESSIONE_MIN, Math.min(ECONOMIA_CITTA_PRESSIONE_MAX, prima + verso * regole.passo * carichi));
	const unita = regole.base * (dati.fattore[articolo] || 1) * (prima + dopo) / 2;
	const totale = unita * quanti * (1 + verso * ECONOMIA_SCAMBIO_MARGINE);
	return esatta ? totale : verso > 0 ? Math.ceil(totale) : Math.floor(totale);
};

// ---- Niente guadagni dal vendere e ricomprare ----
// Per qualche giorno il gioco ricorda cio' che il giocatore ha comprato e venduto:
// rivendere roba appena comprata non rende piu' di quanto e' costata, e ricomprare roba
// appena venduta non costa meno di quanto ha reso. Il guadagno vero lo fanno i mercanti, viaggiando.
const ECONOMIA_MEMORIA_GIORNI = 3;

/** Le materie prime sono una scorta unica del giocatore, le merci stanno nel magazzino di una citta'. */
Barter.prototype.EconomiaChiaveAffare = function(giocatore, articolo, citta)
{
	this.EconomiaPreparaArticoli();
	return ECONOMIA_ARTICOLI[articolo] && !ECONOMIA_ARTICOLI[articolo].merce ?
		giocatore + ":" + articolo : giocatore + ":" + articolo + ":" + citta;
};

/** Quanti dei "quanti" pezzi sono ricordati sul lato "comprato" o "venduto", e per quanti denari.
 *  Con prova = true guarda soltanto, senza toglierli dalla memoria. */
Barter.prototype.EconomiaRipesca = function(lato, chiave, quanti, prova)
{
	const lotti = this.economiaMemoria?.[lato].get(chiave);
	const preso = { "quanti": 0, "denari": 0 };
	if (!lotti)
		return preso;
	for (const lotto of lotti)
	{
		const n = Math.min(lotto.quanti, quanti - preso.quanti);
		if (n <= 0)
			break;
		const valore = lotto.denari * n / lotto.quanti;
		preso.quanti += n;
		preso.denari += valore;
		if (!prova)
		{
			lotto.quanti -= n;
			lotto.denari -= valore;
		}
	}
	if (!prova)
		this.economiaMemoria[lato].set(chiave, lotti.filter(lotto => lotto.quanti > 0));
	return preso;
};

Barter.prototype.EconomiaRicorda = function(lato, chiave, quanti, denari)
{
	if (quanti <= 0)
		return;
	if (!this.economiaMemoria)
		this.economiaMemoria = { "comprato": new Map(), "venduto": new Map() };
	const lotti = this.economiaMemoria[lato].get(chiave) || [];
	lotti.push({ "quanti": quanti, "denari": denari, "giorni": ECONOMIA_MEMORIA_GIORNI });
	this.economiaMemoria[lato].set(chiave, lotti);
};

Barter.prototype.EconomiaMemoriaNuovoGiorno = function()
{
	if (this.economiaMemoria)
		for (const lato in this.economiaMemoria)
			for (const [chiave, lotti] of this.economiaMemoria[lato])
				this.economiaMemoria[lato].set(chiave, lotti.filter(lotto => --lotto.giorni > 0));
};

/**
 * Incassa una vendita che al prezzo del momento renderebbe "prezzo" denari. La parte comprata da poco
 * rende al massimo quanto era costata e non da' il premio dei banchi. Restituisce i denari incassati.
 */
Barter.prototype.EconomiaIncassaVendita = function(cmpPlayer, articolo, citta, quanti, prezzo, voce)
{
	const chiave = this.EconomiaChiaveAffare(cmpPlayer.GetPlayerID(), articolo, citta);
	const comprato = this.EconomiaRipesca("comprato", chiave, quanti);
	const nuovi = quanti - comprato.quanti;
	const ricavoNuovi = prezzo * nuovi / quanti;
	const ricavo = Math.floor(ricavoNuovi + Math.min(prezzo * comprato.quanti / quanti, comprato.denari) + 0.001);
	// Il registro va aperto prima di muovere i denari.
	this.EconomiaSegna(cmpPlayer, voce, ricavo);
	cmpPlayer.AddResource("denari", ricavo);
	const premio = this.EconomiaBanco(cmpPlayer, ricavoNuovi);
	this.EconomiaRicorda("venduto", chiave, nuovi, ricavoNuovi + premio);
	return ricavo;
};

/** Quanto si paga davvero un acquisto che al prezzo del momento costerebbe "prezzo". Solo lettura. */
Barter.prototype.EconomiaCostoAcquisto = function(giocatore, articolo, citta, quanti, prezzo)
{
	const venduto = this.EconomiaRipesca("venduto", this.EconomiaChiaveAffare(giocatore, articolo, citta), quanti, true);
	return Math.ceil(prezzo * (quanti - venduto.quanti) / quanti +
		Math.max(prezzo * venduto.quanti / quanti, venduto.denari) - 0.001);
};

/** L'acquisto e' avvenuto: aggiorna la memoria. */
Barter.prototype.EconomiaSegnaAcquisto = function(giocatore, articolo, citta, quanti, costo)
{
	const chiave = this.EconomiaChiaveAffare(giocatore, articolo, citta);
	const venduto = this.EconomiaRipesca("venduto", chiave, quanti);
	const nuovi = quanti - venduto.quanti;
	this.EconomiaRicorda("comprato", chiave, nuovi, costo * nuovi / quanti);
};

/** Ordine del giocatore: azione "compra" o "vendi" di "quanti" pezzi di un articolo in una sua citta'. */
Barter.prototype.EconomiaScambioManuale = function(giocatore, citta, azione, articolo, quanti)
{
	this.EconomiaPreparaArticoli();
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	quanti = Math.floor(quanti);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !ECONOMIA_ARTICOLI[articolo] || !(quanti >= 1) || quanti > ECONOMIA_SCAMBIO_MAX ||
		azione !== "compra" && azione !== "vendi" || !this.economiaCitta || !this.economiaCitta.get(citta))
		return;
	if (Engine.QueryInterface(citta, IID_Ownership)?.GetOwner() !== giocatore || !this.EconomiaMercatoInCitta(giocatore, citta))
		return this.EconomiaAvviso(giocatore, "To buy and sell you need a market of yours in that city.");
	const nome = this.economiaCitta.get(citta).nome;
	const regole = ECONOMIA_ARTICOLI[articolo];
	this.EconomiaCassa(cmpPlayer);
	if (azione === "vendi")
	{
		if (this.EconomiaScorta(cmpPlayer, articolo, citta) < quanti)
			return this.EconomiaAvviso(giocatore, "You do not have enough " + regole.nome + " (in " + nome + ").");
		const prezzo = this.EconomiaQuotaScambio(citta, articolo, quanti, -1);
		this.EconomiaMuoviScorta(cmpPlayer, articolo, -quanti, citta);
		this.EconomiaMuoviPrezzo(citta, articolo, quanti, -1);
		const ricavo = this.EconomiaIncassaVendita(cmpPlayer, articolo, citta, quanti, prezzo, "vendite");
		this.EconomiaAffare(giocatore, "Sell at " + nome + " " + quanti + " " + regole.nome + " for " + ricavo +
			(ricavo < prezzo ? " (bought recently: you get back what you paid)." : "."));
		return;
	}
	const prezzo = this.EconomiaQuotaScambio(citta, articolo, quanti, 1);
	const costo = this.EconomiaCostoAcquisto(giocatore, articolo, citta, quanti, prezzo);
	if (cmpPlayer.GetResourceCounts().denari < costo)
		return this.EconomiaAvviso(giocatore, "You need " + costo + " denarii.");
	cmpPlayer.AddResource("denari", -costo);
	this.EconomiaSegna(cmpPlayer, "acquisti", costo);
	this.EconomiaMuoviScorta(cmpPlayer, articolo, quanti, citta);
	this.EconomiaMuoviPrezzo(citta, articolo, quanti, 1);
	this.EconomiaSegnaAcquisto(giocatore, articolo, citta, quanti, costo);
	this.EconomiaAffare(giocatore, "Buy at " + nome + " " + quanti + " " + regole.nome + " for " + costo +
		(costo > prezzo ? " (sold recently: you pay back what you received)." : "."));
};

/** Per l'interfaccia: elenco degli articoli commerciabili con nome e tipo. */
Barter.prototype.EconomiaElencoArticoli = function()
{
	this.EconomiaPreparaArticoli();
	return Object.keys(ECONOMIA_ARTICOLI).filter(a => a !== "armi").map(a => ({ "chiave": a, "nome": ECONOMIA_ARTICOLI[a].nome, "merce": ECONOMIA_ARTICOLI[a].merce, "gruppo": this.EconomiaGruppoArticolo(a) }));
};
