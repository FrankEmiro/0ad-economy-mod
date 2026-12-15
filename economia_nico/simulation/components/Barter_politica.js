// Mod economia: la politica, primo passo. Tre cariche da dare ai nobili, una per nobile.
// La carica funziona solo se chi la tiene non e' scontento. Chi ha una carica e' piu' contento,
// i nobili rimasti fuori sono invidiosi, e chi viene rimosso si offende.
// Nello stato si tengono solo dati semplici, cosi' il salvataggio del gioco li conserva.

const ECONOMIA_CARICHE = {
	"tesoriere": { "nome": "Treasurer", "offesa": 20 },
	"generale":  { "nome": "General",  "offesa": 20 },
	"giudice":   { "nome": "Judge",   "offesa": 35 }
};
const ECONOMIA_CARICA_SODDISFATTO = 40;    // sotto questa contentezza la carica non rende
const ECONOMIA_CARICA_UMORE = 15;
const ECONOMIA_CARICA_INVIDIA = -15;
const ECONOMIA_TESORIERE_BONUS = 0.2;      // tasse in piu'
const ECONOMIA_TESORIERE_RUBA = 0.05;      // parte della cassa rubata ogni giorno se scontento
const ECONOMIA_TESORIERE_RUBA_MASSIMO = 40;
const ECONOMIA_GENERALE_DANNO = 1.15;
const ECONOMIA_GENERALE_SEGUITO = 1 / 3;   // parte dei soldati senza signore che segue il generale ribelle
const ECONOMIA_GIUDICE_UMORE = 8;
const ECONOMIA_POLITICA_SOLDATI = ["fante", "cavaliere", "campione"];

/** Vero se questa unita' e' un nobile al servizio del giocatore (il Re non conta). Solo lettura. */
Barter.prototype.EconomiaCandidato = function(giocatore, ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const cmpOwnership = scheda && scheda.nobile && !scheda.re && !scheda.ribelle && Engine.QueryInterface(ent, IID_Ownership);
	return !!cmpOwnership && cmpOwnership.GetOwner() === giocatore;
};

/** Chi tiene una carica, oppure null. Solo lettura. */
Barter.prototype.EconomiaTitolare = function(giocatore, carica)
{
	const cariche = this.economiaCariche && this.economiaCariche.get(giocatore);
	const ent = cariche && cariche[carica];
	return ent && this.EconomiaCandidato(giocatore, ent) ? ent : null;
};

/** Il titolare, solo se e' abbastanza contento da fare il suo lavoro. Solo lettura. */
Barter.prototype.EconomiaCaricaAttiva = function(giocatore, carica)
{
	const ent = this.EconomiaTitolare(giocatore, carica);
	return ent && this.EconomiaUmoreValore(this.economiaUnita.get(ent)) >= ECONOMIA_CARICA_SODDISFATTO ? ent : null;
};

/** La carica di una persona, oppure null. Solo lettura. */
Barter.prototype.EconomiaCaricaDi = function(giocatore, ent)
{
	return Object.keys(ECONOMIA_CARICHE).find(carica => this.EconomiaTitolare(giocatore, carica) === ent) || null;
};

/** Quanto pesa la politica sulla contentezza di una persona. Solo lettura. */
Barter.prototype.EconomiaMotiviPolitica = function(giocatore, ent, scheda, schiavo)
{
	if (scheda.nobile)
	{
		const carica = this.EconomiaCaricaDi(giocatore, ent);
		if (carica)
			return [["office of " + ECONOMIA_CARICHE[carica].nome.toLowerCase(), ECONOMIA_CARICA_UMORE]];
		return Object.keys(ECONOMIA_CARICHE).some(c => this.EconomiaTitolare(giocatore, c)) ?
			[["envy: holds no office", ECONOMIA_CARICA_INVIDIA]] : [];
	}
	return !schiavo && this.EconomiaCaricaAttiva(giocatore, "giudice") ? [["there is a judge", ECONOMIA_GIUDICE_UMORE]] : [];
};

/** Il nobile perde la carica che aveva e si offende. */
Barter.prototype.EconomiaRevoca = function(giocatore, carica)
{
	const ent = this.EconomiaTitolare(giocatore, carica);
	if (!ent)
		return;
	delete this.economiaCariche.get(giocatore)[carica];
	const scheda = this.economiaUnita.get(ent);
	scheda.umore = Math.max(0, this.EconomiaUmoreValore(scheda) - ECONOMIA_CARICHE[carica].offesa);
	this.EconomiaUmoreMostra(ent);
	this.EconomiaAvviso(giocatore, scheda.nome + " is no longer " + ECONOMIA_CARICHE[carica].nome.toLowerCase() + " and takes offence.");
};

/** Ordine del giocatore: dare una carica a un nobile, oppure (nobile 0) lasciarla vuota. */
Barter.prototype.EconomiaNominaCarica = function(giocatore, carica, nobile)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !ECONOMIA_CARICHE.hasOwnProperty(carica))
		return;
	if (!nobile)
		return this.EconomiaRevoca(giocatore, carica);
	if (!this.EconomiaCandidato(giocatore, nobile) || this.EconomiaTitolare(giocatore, carica) === nobile)
		return;
	if (!this.economiaCariche)
		this.economiaCariche = new Map();
	if (!this.economiaCariche.has(giocatore))
		this.economiaCariche.set(giocatore, {});
	const cariche = this.economiaCariche.get(giocatore);
	// Chi cambia posto lascia quello di prima senza offendersi.
	const prima = this.EconomiaCaricaDi(giocatore, nobile);
	if (prima)
		delete cariche[prima];
	this.EconomiaRevoca(giocatore, carica);
	cariche[carica] = nobile;
	const scheda = this.economiaUnita.get(nobile);
	if (!prima)
		this.EconomiaUmoreAggiungi(nobile, scheda, ECONOMIA_CARICA_UMORE);
	this.EconomiaAvviso(giocatore, scheda.nome + " is your new " + ECONOMIA_CARICHE[carica].nome.toLowerCase() + ".");
};

/** Il tesoriere contento fa rendere di piu' le tasse. */
Barter.prototype.EconomiaBonusTesoriere = function(cmpPlayer, tassa)
{
	if (!tassa || !this.EconomiaCaricaAttiva(cmpPlayer.GetPlayerID(), "tesoriere"))
		return;
	const extra = this.EconomiaInteri(this.EconomiaCassa(cmpPlayer), "restoTesoriere", tassa * ECONOMIA_TESORIERE_BONUS);
	this.EconomiaSegna(cmpPlayer, "cariche", extra);
	cmpPlayer.AddResource("denari", extra);
};

/** Una volta al giorno: il tesoriere scontento mette le mani nella cassa. */
Barter.prototype.EconomiaPoliticaGiorno = function(cmpPlayer)
{
	const giocatore = cmpPlayer.GetPlayerID();
	const ent = this.EconomiaTitolare(giocatore, "tesoriere");
	if (!ent || this.EconomiaCaricaAttiva(giocatore, "tesoriere"))
		return;
	const rubati = Math.min(ECONOMIA_TESORIERE_RUBA_MASSIMO,
		Math.floor(cmpPlayer.GetResourceCounts().denari * ECONOMIA_TESORIERE_RUBA));
	if (rubati <= 0)
		return;
	const scheda = this.economiaUnita.get(ent);
	this.EconomiaSegna(cmpPlayer, "ruberie", rubati);
	cmpPlayer.AddResource("denari", -rubati);
	scheda.borsa += rubati;
	this.EconomiaAvviso(giocatore, "Missing from the treasury: " + rubati + " denarii: " + scheda.nome + ", the treasurer, is unhappy.");
};

/** Una volta al secondo: libera le cariche di chi non c'e' piu' e da' ai soldati la forza del generale. */
Barter.prototype.EconomiaPoliticaSecondo = function(giocatore, unita)
{
	const cariche = this.economiaCariche && this.economiaCariche.get(giocatore);
	if (cariche)
		for (const carica in cariche)
			if (!this.EconomiaCandidato(giocatore, cariche[carica]))
			{
				delete cariche[carica];
				this.EconomiaAvviso(giocatore, "The office of " + ECONOMIA_CARICHE[carica].nome.toLowerCase() + " is now vacant.");
			}

	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	const guidati = !!this.EconomiaCaricaAttiva(giocatore, "generale");
	for (const ent of unita)
	{
		const presente = cmpModifiersManager.HasAnyModifier("EconomiaGenerale", ent);
		const attivo = guidati && ECONOMIA_POLITICA_SOLDATI.indexOf(this.EconomiaCategoria(ent)) !== -1 &&
			!this.economiaUnita?.get(ent)?.ribelle;
		if (attivo && !presente)
		{
			const modifiche = {};
			for (const tipo of ["Melee", "Ranged"])
				for (const danno of ["Hack", "Pierce", "Crush"])
					modifiche["Attack/" + tipo + "/Damage/" + danno] = [{ "affects": ["Unit"], "multiply": ECONOMIA_GENERALE_DANNO }];
			cmpModifiersManager.AddModifiers("EconomiaGenerale", modifiche, ent);
		}
		else if (!attivo && presente)
			cmpModifiersManager.RemoveAllModifiers("EconomiaGenerale", ent);
	}
};

/** Se si ribella il generale, i soldati senza signore piu' vicini lo seguono. Restituisce [unita', scheda]. */
Barter.prototype.EconomiaSeguitoGenerale = function(giocatore, signore)
{
	const la = Engine.QueryInterface(signore, IID_Position);
	if (this.EconomiaTitolare(giocatore, "generale") !== signore || !la || !la.IsInWorld())
		return [];
	const qui = la.GetPosition2D();
	const liberi = [];
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		const scheda = this.economiaUnita.get(ent);
		const posto = Engine.QueryInterface(ent, IID_Position);
		if (ent !== signore && scheda && !scheda.nobile && !scheda.re && scheda.signore === undefined &&
			posto && posto.IsInWorld() && ECONOMIA_POLITICA_SOLDATI.indexOf(this.EconomiaCategoria(ent)) !== -1)
			liberi.push([ent, scheda, qui.distanceTo(posto.GetPosition2D())]);
	}
	liberi.sort((a, b) => a[2] - b[2] || a[0] - b[0]);
	return liberi.slice(0, Math.ceil(liberi.length * ECONOMIA_GENERALE_SEGUITO)).map(([ent, scheda]) => [ent, scheda]);
};

/** Dati per la linguetta Politica. Solo lettura. */
Barter.prototype.EconomiaStatoPolitica = function(giocatore)
{
	const nobili = [];
	if (giocatore > 0 && this.economiaUnita)
		for (const [ent, scheda] of this.economiaUnita)
		{
			if (!this.EconomiaCandidato(giocatore, ent))
				continue;
			const valore = this.EconomiaUmoreValore(scheda);
			const fascia = this.EconomiaUmoreFascia(valore);
			nobili.push({
				"ent": ent,
				"nome": scheda.nome,
				"casata": scheda.casata === undefined ? "-" : this.EconomiaNomeCasata(scheda.casata),
				"umore": Math.round(valore),
				"umoreChiave": fascia[1],
				"umoreNome": fascia[2],
				"carica": this.EconomiaCaricaDi(giocatore, ent),
				"sudditi": this.EconomiaSudditiDi(ent).length
			});
		}
	const cariche = Object.keys(ECONOMIA_CARICHE).map(id =>
	{
		const ent = giocatore > 0 ? this.EconomiaTitolare(giocatore, id) : null;
		return { "id": id, "ent": ent, "attiva": ent !== null && !!this.EconomiaCaricaAttiva(giocatore, id) };
	});
	return { "nobili": nobili, "cariche": cariche, "leggi": this.EconomiaStatoLeggi(giocatore) };
};

/**
 * Una volta al secondo: chi ha una carica ne porta il vestito (gruppo di varianti economiaCarica, vedi
 * crea_aspetto.py); chi la perde torna come prima.
 */
Barter.prototype.EconomiaVestiCariche = function()
{
	if (!this.economiaUnita)
		return;
	const cariche = new Map();
	for (const [, posti] of this.economiaCariche || [])
		for (const carica in posti)
			if (posti[carica])
				cariche.set(posti[carica], carica);
	for (const [ent, scheda] of this.economiaUnita)
	{
		const carica = cariche.get(ent);
		// Si ricorda anche l'unita': una sostituita (promozione) va rivestita.
		const chiave = carica ? ent + ":" + carica : undefined;
		if (scheda.caricaVista === chiave)
			continue;
		const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
		if (!cmpVisual)
			continue;
		scheda.caricaVista = chiave;
		cmpVisual.SetVariant("economiaCarica", carica ? "economia_carica_" + carica : "economia_senzacarica");
		// Cambiare vestito ricostruisce il modello e perde il colore: si ridà quello giusto.
		this.EconomiaColora(ent, scheda.livello || 0);
	}
};
