// Mod economia: i sudditi di un nobile (guardie, sudditi liberi e schiavi, vedi Barter_schiavi.js)
// e la ribellione del nobile.
// La guardia scorta il signore, che le paga meta' dello stipendio. Il suddito libero rende di piu'
// e quel di piu' viene pagato al signore; in cambio vuole essere protetto.

const ECONOMIA_SUDDITI_MASSIMO = 50;
Barter.prototype.ECONOMIA_SUDDITI_MASSIMO = ECONOMIA_SUDDITI_MASSIMO;
const ECONOMIA_SUDDITO_EXTRA = 0.2;            // merce in piu' consegnata da un suddito libero
const ECONOMIA_GUARDIA_PARTE_SIGNORE = 0.5;    // parte della paga di una guardia a carico del signore
const ECONOMIA_SIGNORE_RISERVA = 20;           // denari che il signore tiene per se'
Barter.prototype.ECONOMIA_SIGNORE_RISERVA = ECONOMIA_SIGNORE_RISERVA;
const ECONOMIA_GIORNI_SENZA_PAGA_SIGNORE = 2;
const ECONOMIA_GIORNI_SENZA_GUARDIE = 3;
const ECONOMIA_GUARDIE = ["fante", "cavaliere", "campione"];
const ECONOMIA_RAGGIO_DIFESA = 50;             // metri entro cui un suddito libero accorre
const ECONOMIA_RIBELLI_SOTTO = 40;             // i sudditi liberi cosi' scontenti seguono il ribelle

/** La scheda del signore, se e' ancora un nobile del giocatore; altrimenti null. */
Barter.prototype.EconomiaSignore = function(giocatore, ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const cmpOwnership = scheda && scheda.nobile && Engine.QueryInterface(ent, IID_Ownership);
	return cmpOwnership && cmpOwnership.GetOwner() === giocatore ? scheda : null;
};

/** Le schede dei sudditi di un nobile, come coppie [unita', scheda]. Solo lettura. */
Barter.prototype.EconomiaSudditiDi = function(signore)
{
	return this.economiaUnita ? Array.from(this.economiaUnita).filter(([, scheda]) => scheda.signore === signore) : [];
};

/** Che legame puo' prendere un'unita': "guardia", "suddito" o null. Solo lettura. */
Barter.prototype.EconomiaTipoSuddito = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	if (!scheda || scheda.carriera === "notabile" || scheda.mercenario)
		return null;
	const categoria = this.EconomiaCategoria(ent);
	if (categoria === "civile")
		return "suddito";
	return ECONOMIA_GUARDIE.indexOf(categoria) !== -1 && Engine.QueryInterface(ent, IID_UnitAI)?.CanGuard() ? "guardia" : null;
};

/** Il nobile con un posto libero piu' vicino; null se non ce n'e'. Solo lettura. */
Barter.prototype.EconomiaSignoreLibero = function(giocatore, ent)
{
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!this.economiaUnita || !cmpPosition || !cmpPosition.IsInWorld())
		return null;
	const qui = cmpPosition.GetPosition2D();
	let scelto = null;
	let distanza = Infinity;
	for (const [signore, scheda] of this.economiaUnita)
	{
		if (!scheda.nobile || signore === ent || !this.EconomiaSignore(giocatore, signore) ||
			this.EconomiaSudditiDi(signore).length >= this.EconomiaMassimoSudditi(signore))
			continue;
		const la = Engine.QueryInterface(signore, IID_Position);
		const d = la && la.IsInWorld() ? qui.distanceTo(la.GetPosition2D()) : Number.MAX_VALUE;
		if (scelto === null || d < distanza)
		{
			scelto = signore;
			distanza = d;
		}
	}
	return scelto;
};

/** Dati per l'interfaccia. Solo lettura. */
Barter.prototype.EconomiaLegame = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const dati = { "legame": "", "signoreNome": "", "puoLegame": null, "sudditi": null };
	if (!scheda)
		return dati;
	if (scheda.nobile)
	{
		const sudditi = this.EconomiaSudditiDi(ent);
		dati.sudditi = {
			"guardie": sudditi.filter(([, s]) => s.legame === "guardia").length,
			"liberi": sudditi.filter(([, s]) => s.legame === "suddito").length,
			"schiavi": sudditi.filter(([, s]) => s.legame === "schiavo").length,
			"massimo": this.EconomiaMassimoSudditi(ent),
			"schiera": !!scheda.schiera,
			"scorta": this.EconomiaScortaDi(ent).length,
			"idGuardie": sudditi.filter(([, s]) => s.legame === "guardia").map(([e]) => e),
			"idSchiavi": sudditi.filter(([, s]) => s.legame === "schiavo").map(([e]) => e),
			"idLiberi": sudditi.filter(([, s]) => s.legame === "suddito").map(([e]) => e),
			"resaSchiavi": {
				"oggi": scheda.schiaviOggi || 0, "ieri": scheda.schiaviIeri || 0, "totale": scheda.schiaviTotale || 0,
				"elenco": sudditi.filter(([, s]) => s.legame === "schiavo").map(([, s]) => [s.nome, s.resaIeri || 0, s.resaTotale || 0])
			}
		};
	}
	else if (scheda.signore !== undefined)
	{
		dati.legame = scheda.legame;
		dati.signoreNome = this.economiaUnita.get(scheda.signore)?.nome || "";
	}
	else
	{
		const tipo = this.EconomiaTipoSuddito(ent);
		if (tipo && this.EconomiaSignoreLibero(Engine.QueryInterface(ent, IID_Ownership).GetOwner(), ent) !== null)
			dati.puoLegame = tipo;
	}
	Object.assign(dati, this.EconomiaSchiavitu(ent));
	return dati;
};

/** Ordine del giocatore: queste unita' prendono come signore il nobile piu' vicino. */
Barter.prototype.EconomiaSottometti = function(giocatore, unita)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	let fatti = 0;
	let senzaPosto = 0;
	for (const ent of unita)
	{
		const scheda = this.EconomiaMiaPersona(giocatore, ent);
		const tipo = scheda && scheda.signore === undefined && this.EconomiaTipoSuddito(ent);
		if (!tipo)
			continue;
		const signore = this.EconomiaSignoreLibero(giocatore, ent);
		if (signore === null)
		{
			++senzaPosto;
			continue;
		}
		scheda.signore = signore;
		scheda.legame = tipo;
		++fatti;
		if (tipo === "guardia")
			Engine.QueryInterface(ent, IID_UnitAI).Guard(signore, false);
		this.EconomiaAvviso(giocatore, scheda.nome + (tipo === "guardia" ? " swears loyalty to " : " asks for protection from ") +
			this.economiaUnita.get(signore).nome + ".");
	}
	if (!fatti && senzaPosto)
		this.EconomiaAvviso(giocatore, "There is no noble with room (20 subjects each, up to " + ECONOMIA_SUDDITI_MASSIMO + " with fortresses and villas).");
};

Barter.prototype.EconomiaSciogli = function(ent, scheda)
{
	const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
	if (cmpUnitAI && scheda.legame === "guardia" && cmpUnitAI.IsGuardOf() === scheda.signore)
		cmpUnitAI.RemoveGuard();
	delete scheda.signore;
	delete scheda.legame;
	delete scheda.senzaSignorePaga;
	delete scheda.senzaGuardie;
};

/** Ordine del giocatore: tutti i sudditi di questo nobile tornano da lui (guardie alla scorta, gli altri a piedi). */
Barter.prototype.EconomiaRichiama = function(giocatore, unita)
{
	for (const signore of unita)
	{
		if (!this.EconomiaSignore(giocatore, signore) || !this.EconomiaMiaPersona(giocatore, signore))
			continue;
		let richiamati = 0;
		for (const [ent, suddito] of this.EconomiaSudditiDi(signore))
		{
			const cmpPosition = Engine.QueryInterface(ent, IID_Position);
			const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
			if (!cmpUnitAI || !cmpPosition || !cmpPosition.IsInWorld() || suddito.ribelle)
				continue;
			if (suddito.legame === "guardia")
				cmpUnitAI.Guard(signore, false);
			else
				cmpUnitAI.WalkToTarget(signore, false);
			++richiamati;
		}
		this.EconomiaAvviso(giocatore, this.economiaUnita.get(signore).nome + (richiamati ?
			" recalls his men: " + richiamati + "." : " has nobody to recall."));
	}
};

/** Ordine del giocatore: lasciare il signore. */
Barter.prototype.EconomiaLascia = function(giocatore, unita)
{
	for (const ent of unita)
	{
		const scheda = this.EconomiaMiaPersona(giocatore, ent);
		if (scheda && this.EconomiaCategoria(ent) === "schiavo")
			this.EconomiaLibera(giocatore, ent, scheda);
		else if (scheda && scheda.signore !== undefined)
		{
			this.EconomiaSciogli(ent, scheda);
			this.EconomiaAvviso(giocatore, scheda.nome + " no longer has a lord.");
		}
	}
};

/** Una volta al secondo: scioglie i legami caduti e rimanda le guardie ferme dal signore. */
Barter.prototype.EconomiaControllaSudditi = function(giocatore, unita)
{
	let liberati = 0;
	for (const ent of unita)
	{
		const scheda = this.economiaUnita && this.economiaUnita.get(ent);
		// L'elenco e' di inizio secondo: chi si e' appena ribellato non e' piu' nostro.
		if (!scheda || scheda.ribelle)
			continue;
		// Lo schiavo rimasto senza padrone passa a un altro nobile oppure diventa libero.
		if (this.EconomiaCategoria(ent) === "schiavo" && !this.EconomiaSignore(giocatore, scheda.signore))
		{
			this.EconomiaSchiavoSenzaPadrone(giocatore, ent, scheda);
			continue;
		}
		if (scheda.signore === undefined)
			continue;
		if (!this.EconomiaSignore(giocatore, scheda.signore))
		{
			this.EconomiaSciogli(ent, scheda);
			++liberati;
			continue;
		}
		if (scheda.legame !== "guardia" || this.EconomiaGuidato(ent))
			continue;
		// Una guardia che ha finito un altro ordine torna alla scorta.
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		const la = Engine.QueryInterface(scheda.signore, IID_Position);
		const qui = Engine.QueryInterface(ent, IID_Position);
		if (cmpUnitAI && cmpUnitAI.IsIdle() && la && la.IsInWorld() && qui && qui.IsInWorld())
			cmpUnitAI.Guard(scheda.signore, false);
	}
	if (liberati)
		this.EconomiaAvviso(giocatore, "Subjects left without a lord: " + liberati + ".");
};

/**
 * La paga di una guardia: meta' esce dalla borsa del signore, il resto dalla cassa.
 * Restituisce quanto arriva alla guardia; null se paga tutto la cassa (nessun signore).
 */
Barter.prototype.EconomiaPagaGuardia = function(cmpPlayer, ent, scheda, dovuta)
{
	const giocatore = cmpPlayer.GetPlayerID();
	const signore = scheda.legame === "guardia" && this.EconomiaSignore(giocatore, scheda.signore);
	if (!signore)
		return null;
	const quotaSignore = Math.ceil(dovuta * ECONOMIA_GUARDIA_PARTE_SIGNORE);
	const dalSignore = Math.max(0, Math.min(quotaSignore, Math.floor(signore.borsa - ECONOMIA_SIGNORE_RISERVA)));
	scheda.senzaSignorePaga = dalSignore < quotaSignore ? (scheda.senzaSignorePaga || 0) + 1 : 0;
	if (scheda.senzaSignorePaga >= ECONOMIA_GIORNI_SENZA_PAGA_SIGNORE)
	{
		this.EconomiaAvviso(giocatore, scheda.nome + " leaves the guard: the lord cannot pay. Back on the treasury's payroll.");
		this.EconomiaSciogli(ent, scheda);
		return null;
	}
	const dallaCassa = Math.max(0, Math.min(dovuta - quotaSignore, Math.floor(cmpPlayer.GetResourceCounts().denari)));
	this.EconomiaSegna(cmpPlayer, "paghe", dallaCassa);
	cmpPlayer.AddResource("denari", -dallaCassa);
	signore.borsa -= dalSignore;
	scheda.borsa += dalSignore + dallaCassa;
	return dalSignore + dallaCassa;
};

/** Il passo di un giorno del suddito libero: senza guardie attorno al signore, prima o poi se ne va. */
Barter.prototype.EconomiaGiornoSuddito = function(giocatore, ent, scheda)
{
	if (scheda.legame !== "suddito")
		return;
	const protetto = this.EconomiaSudditiDi(scheda.signore).some(([, s]) => s.legame === "guardia");
	scheda.senzaGuardie = protetto ? 0 : (scheda.senzaGuardie || 0) + 1;
	if (scheda.senzaGuardie === 1)
		this.EconomiaAvviso(giocatore, scheda.nome + " asks for protection: their lord has no guards.");
	if (scheda.senzaGuardie >= ECONOMIA_GIORNI_SENZA_GUARDIE)
	{
		this.EconomiaAvviso(giocatore, scheda.nome + " leaves the lord: does not feel protected.");
		this.EconomiaSciogli(ent, scheda);
	}
};

/**
 * Consegna di un suddito libero: arriva il 20% di merce in piu' e la cassa ne paga
 * il valore al signore (tassato come ogni rendita).
 */
Barter.prototype.EconomiaConsegnaSuddito = function(cmpPlayer, ent, consegnato)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	if (!scheda || scheda.legame !== "suddito" && scheda.legame !== "schiavo" ||
		!this.EconomiaSignore(cmpPlayer.GetPlayerID(), scheda.signore))
		return;
	// Il libero porta merce in piu' e il padrone ne ha il valore; dello schiavo il padrone ha meta' di tutto.
	const schiavo = scheda.legame === "schiavo";
	const id = cmpPlayer.GetPlayerID();
	const domanda = this.economiaDomanda && this.economiaDomanda[id];
	if (!scheda.resti)
		scheda.resti = {};
	let valore = 0;
	for (const risorsa in consegnato)
	{
		if (!(consegnato[risorsa] > 0))
			continue;
		const quantita = consegnato[risorsa] * (schiavo ? this.ECONOMIA_SCHIAVO_PARTE : ECONOMIA_SUDDITO_EXTRA);
		if (!schiavo)
		{
			const extra = this.EconomiaInteri(scheda.resti, risorsa, quantita);
			this.EconomiaSegna(cmpPlayer, risorsa === "food" ? "ciboExtra" : "materialiExtra", extra);
			cmpPlayer.AddResource(risorsa, extra);
		}
		valore += quantita * (domanda && domanda[risorsa] !== undefined ? this.EconomiaPrezzo(cmpPlayer, risorsa, domanda) : 1);
	}
	const padrone = this.economiaUnita.get(scheda.signore);
	const prima = padrone.rendite || 0;
	this.EconomiaPagaRendita(cmpPlayer, scheda.signore, valore, "sudditi");
	if (schiavo)
	{
		// Quanto e' arrivato davvero in borsa al padrone, tasse comprese: serve a mostrargli cosa rendono gli schiavi.
		const preso = (padrone.rendite || 0) - prima;
		scheda.resaTotale = (scheda.resaTotale || 0) + preso;
		scheda.resaOggi = (scheda.resaOggi || 0) + preso;
		padrone.schiaviTotale = (padrone.schiaviTotale || 0) + preso;
		padrone.schiaviOggi = (padrone.schiaviOggi || 0) + preso;
	}
};

/** Il signore e' attaccato: i sudditi liberi vicini accorrono (le guardie lo fanno gia' da sole). */
Barter.prototype.EconomiaSignoreAttaccato = function(signore, aggressore)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(signore);
	const la = scheda && scheda.nobile && Engine.QueryInterface(signore, IID_Position);
	if (!la || !la.IsInWorld())
		return;
	for (const [ent, suddito] of this.EconomiaSudditiDi(signore))
	{
		const accorre = suddito.legame === "suddito" || suddito.legame === "schiavo" && this.EconomiaBenNutrito(suddito);
		const qui = accorre && Engine.QueryInterface(ent, IID_Position);
		if (!qui || !qui.IsInWorld() || this.EconomiaGuidato(ent) || qui.GetPosition2D().distanceTo(la.GetPosition2D()) > ECONOMIA_RAGGIO_DIFESA)
			continue;
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		if (cmpUnitAI && cmpUnitAI.order?.type !== "Attack" && cmpUnitAI.CanAttack(aggressore))
			cmpUnitAI.Attack(aggressore, false, false, true);
	}
};

/**
 * Il nobile scontento diventa nemico: passa alla natura (giocatore 0) con le guardie
 * e con i sudditi liberi scontenti. La borsa resta addosso: chi lo abbatte la recupera.
 */
Barter.prototype.EconomiaRibellione = function(giocatore, signore, scheda)
{
	const seguaci = [];
	// Si guarda prima di toccare il resto: dopo la ribellione la carica non risulta piu'.
	const esercito = this.EconomiaSeguitoGenerale(giocatore, signore);
	for (const [ent, suddito] of this.EconomiaSudditiDi(signore))
	{
		// Lo schiavo segue il padrone solo se e' ben nutrito.
		const segue = suddito.legame === "guardia" || (suddito.legame === "schiavo" ? this.EconomiaBenNutrito(suddito) :
			this.EconomiaUmoreValore(suddito) < ECONOMIA_RIBELLI_SOTTO);
		this.EconomiaSciogli(ent, suddito);
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		if (segue && cmpPosition && cmpPosition.IsInWorld())
			seguaci.push([ent, suddito]);
	}
	seguaci.push(...esercito);
	this.EconomiaStendardiRibelli(signore);
	const feudi = this.EconomiaFeudiRibelli(signore);
	this.EconomiaAvviso(giocatore, scheda.nome + " rebels and is your enemy! Following them: " + seguaci.length +
		(feudi ? ", and takes away the centres they founded: " + feudi : "") + ".");
	for (const [ent, ribelle] of [[signore, scheda], ...seguaci])
		this.EconomiaPassaAiRibelli(ent, ribelle);
};

Barter.prototype.EconomiaPassaAiRibelli = function(ent, scheda)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	for (const nome of ["EconomiaNotabile", "EconomiaFame", "EconomiaFreddo", "EconomiaContento", "EconomiaScontento", "EconomiaSenzaPaga", "EconomiaGenerale", "EconomiaColpo"])
		if (cmpModifiersManager.HasAnyModifier(nome, ent))
			cmpModifiersManager.RemoveAllModifiers(nome, ent);
	scheda.ribelle = true;
	delete scheda.rivolta;
	delete scheda.carriera;
	delete scheda.mercenario;
	Engine.QueryInterface(ent, IID_Ownership).SetOwner(0);
	const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
	if (cmpUnitAI)
		cmpUnitAI.SwitchToStance("aggressive");
	const cmpStatusBars = Engine.QueryInterface(ent, IID_StatusBars);
	if (cmpStatusBars)
		cmpStatusBars.RegenerateSprites();
	// Rosso: il ribelle si deve riconoscere a colpo d'occhio.
	const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
	if (cmpVisual)
		cmpVisual.SetShadingColor(1, 0.4, 0.35, 1);
};
