// Mod economia: l'Ambasciatore. Si addestra al centro civico (uno per volta). In terra nemica e' neutrale:
// nessuno puo' colpirlo e lui non puo' colpire. Vicino a un centro civico nemico tratta denari: i soldi si
// muovono solo quando l'altro accetta. Con "Tradisci" perde per sempre la neutralita'.

Barter.prototype.economiaAmbasciatoreDati = {
	"vicino": 60,             // metri dal centro civico nemico entro cui si puo' trattare
	"massimo": 5000,          // denari di una singola proposta
	"scadenza": 90,           // secondi per rispondere a una proposta
	"uscita": 30,             // secondi per andarsene dopo l'espulsione
	"bando": 300,             // secondi in cui chi l'ha espulso non lo riceve piu'
	"sfiducia": 600,          // secondi in cui, dopo un tradimento, nessuno riceve i suoi ambasciatori
	"scontento": 10,          // contentezza persa da ogni suo nobile dopo un tradimento
	"computerAttesa": 300,    // il computer paga al massimo una volta ogni tanti secondi
	"computerParte": 0.25,    // ... e al massimo questa parte della sua cassa
	"computerForza": 1.5      // ... e solo se chi chiede ha tante volte i suoi soldati
};

Barter.prototype.EconomiaEUnAmbasciatore = function(ent)
{
	return !!Engine.QueryInterface(ent, IID_Identity)?.HasClass("EconomiaAmbasciatore");
};

Barter.prototype.EconomiaNomeGiocatore = function(giocatore)
{
	return QueryPlayerIDInterface(giocatore, IID_Identity)?.GetName() || "?";
};

/** Registra un ambasciatore appena nato e lo veste come un nobile. */
Barter.prototype.EconomiaAmbasciatoreNuovo = function(ent)
{
	if (!this.economiaAmbasciatori)
		this.economiaAmbasciatori = new Map();
	if (this.economiaAmbasciatori.has(ent))
		return;
	this.economiaAmbasciatori.set(ent, {
		"padrone": Engine.QueryInterface(ent, IID_Ownership).GetOwner(),
		"neutrale": false, "traditore": false, "ospite": 0, "vicino": false, "espulso": 0, "proposta": null
	});
	Engine.QueryInterface(ent, IID_Visual)?.SetVariant("economia", "economia_nobile");
	Engine.QueryInterface(ent, IID_StatusBars)?.RegenerateSprites();
};

/** Vale per attacchi, fuoco, bombe e fame. Solo lettura. */
Barter.prototype.EconomiaNeutrale = function(ent)
{
	const dati = this.economiaAmbasciatori && this.economiaAmbasciatori.get(ent);
	return !!dati && dati.neutrale;
};

/** Finche' non tradisce non puo' appiccare fuochi ne' piazzare bombe. Solo lettura. */
Barter.prototype.EconomiaAmbasciatoreInPace = function(ent)
{
	const dati = this.economiaAmbasciatori && this.economiaAmbasciatori.get(ent);
	return !!dati && !dati.traditore;
};

/** Chi ha espulso un ambasciatore non ne riceve altri dello stesso giocatore per un po'. */
Barter.prototype.EconomiaBando = function(padrone, ospite, comincia)
{
	const chiave = padrone + ":" + ospite;
	if (comincia)
	{
		if (!this.economiaBandi)
			this.economiaBandi = {};
		this.economiaBandi[chiave] = this.economiaSecondo + this.economiaAmbasciatoreDati.bando;
	}
	return !!this.economiaBandi && this.economiaBandi[chiave] > this.economiaSecondo;
};

/** Secondi in cui nessuno riceve gli ambasciatori di questo giocatore. Solo lettura. */
Barter.prototype.EconomiaSfiducia = function(giocatore)
{
	const fine = this.economiaSfiducia && this.economiaSfiducia[giocatore] || 0;
	return Math.max(0, fine - (this.economiaSecondo || 0));
};

/** Si puo' addestrare? Restituisce il motivo del rifiuto, oppure "". Solo lettura. */
Barter.prototype.EconomiaAmbasciatoreRifiuto = function(giocatore, quanti)
{
	const sfiducia = this.EconomiaSfiducia(giocatore);
	if (sfiducia)
		return "After the betrayal nobody receives your ambassadors: wait another " + Math.ceil(sfiducia / 60) + " minuti.";
	let gia = quanti > 1;
	for (const [ent, dati] of this.economiaAmbasciatori || [])
		if (dati.padrone === giocatore && !dati.traditore && Engine.QueryInterface(ent, IID_Health)?.GetHitpoints() > 0)
			gia = true;
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
		for (const [, item] of Engine.QueryInterface(ent, IID_Trainer)?.queue || [])
			if (item.templateName.endsWith("/economia_ambasciatore"))
				gia = true;
	return gia ? "You can have only one ambassador at a time." : "";
};

/** Torri e soldati vicini rifanno l'elenco dei bersagli: serve quando la neutralita' comincia o finisce. */
Barter.prototype.EconomiaAmbasciatoreBersagli = function(ent, neutrale)
{
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return;
	const padrone = Engine.QueryInterface(ent, IID_Ownership).GetOwner();
	const altri = [];
	for (let i = 1; i < Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers(); ++i)
		if (i !== padrone && this.EconomiaNemici(i, padrone))
			altri.push(i);
	if (!altri.length)
		return;
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	for (const torre of cmpRangeManager.ExecuteQueryAroundPos(cmpPosition.GetPosition2D(), 0, 150, altri, IID_BuildingAI, false))
	{
		const cmpBuildingAI = Engine.QueryInterface(torre, IID_BuildingAI);
		cmpBuildingAI.targetUnits = [];
		cmpBuildingAI.SetupRangeQuery();
		cmpBuildingAI.SetupGaiaRangeQuery();
	}
	if (neutrale)
		return;
	for (const soldato of cmpRangeManager.ExecuteQueryAroundPos(cmpPosition.GetPosition2D(), 0, 60, altri, IID_UnitAI, false))
	{
		const cmpUnitAI = Engine.QueryInterface(soldato, IID_UnitAI);
		if (cmpUnitAI.IsIdle() && !cmpUnitAI.IsFormationController())
			cmpUnitAI.FindNewTargets();
	}
};

Barter.prototype.EconomiaAmbasciatoreCambia = function(ent, dati, neutrale)
{
	if (dati.neutrale === neutrale)
		return;
	dati.neutrale = neutrale;
	Engine.QueryInterface(ent, IID_Resistance)?.SetInvulnerability(neutrale);
	this.EconomiaAmbasciatoreBersagli(ent, neutrale);
	Engine.QueryInterface(ent, IID_StatusBars)?.RegenerateSprites();
};

/** Il padrone nemico della terra dove si trova, oppure 0. */
Barter.prototype.EconomiaAmbasciatoreOspite = function(ent, padrone)
{
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return 0;
	const pos = cmpPosition.GetPosition2D();
	const terra = Engine.QueryInterface(SYSTEM_ENTITY, IID_TerritoryManager).GetOwner(pos.x, pos.y);
	return terra > 0 && terra !== padrone && (this.EconomiaNemici(padrone, terra) || this.EconomiaNemici(terra, padrone)) ? terra : 0;
};

Barter.prototype.EconomiaAmbasciatoreVicino = function(ent, ospite)
{
	if (!ospite)
		return false;
	const pos = Engine.QueryInterface(ent, IID_Position).GetPosition2D();
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager)
		.ExecuteQueryAroundPos(pos, 0, this.economiaAmbasciatoreDati.vicino, [ospite], IID_BuildingAI, false)
		.some(e => Engine.QueryInterface(e, IID_Identity)?.HasClass("CivCentre") && !Engine.QueryInterface(e, IID_Foundation));
};

/** Una volta al secondo: confini, espulsioni, scadenze e risposte del computer. */
Barter.prototype.EconomiaAmbasciatoriSecondo = function()
{
	for (const [ent, dati] of Array.from(this.economiaAmbasciatori || []))
	{
		const cmpHealth = Engine.QueryInterface(ent, IID_Health);
		const padrone = Engine.QueryInterface(ent, IID_Ownership)?.GetOwner();
		if (!cmpHealth || !cmpHealth.GetHitpoints() || !(padrone > 0))
		{
			this.EconomiaPropostaChiudi(dati, "The ambassador is gone: the negotiation is over.");
			this.economiaAmbasciatori.delete(ent);
			continue;
		}
		if (dati.padrone !== padrone)
		{
			this.EconomiaPropostaChiudi(dati, "The ambassador changed owner: the negotiation is over.");
			dati.padrone = padrone;
		}
		if (dati.traditore)
			continue;

		const ospite = this.EconomiaAmbasciatoreOspite(ent, padrone);
		if (ospite !== dati.ospite)
		{
			this.EconomiaPropostaChiudi(dati, "The ambassador has left: the negotiation is over.");
			// Espulso e uscito in tempo: resta vivo, ma per un po' li' non lo ricevono piu'.
			if (dati.espulso)
				this.EconomiaBando(padrone, dati.ospite, true);
			dati.ospite = ospite;
			dati.espulso = 0;
			if (ospite && !this.EconomiaBando(padrone, ospite) && !this.EconomiaSfiducia(padrone))
			{
				this.EconomiaAvviso(ospite, "An ambassador of " + this.EconomiaNomeGiocatore(padrone) +
					" has entered your land: he is neutral. Select him if you want to expel him.");
				this.EconomiaAvviso(padrone, "Your ambassador is in enemy land: he is now neutral. Bring him near the civic centre to negotiate.");
			}
			else if (ospite)
				this.EconomiaAvviso(padrone, "Your ambassador is not received in this land: he can be killed.");
		}
		if (dati.espulso && dati.espulso <= this.economiaSecondo)
		{
			dati.espulso = 0;
			this.EconomiaBando(padrone, ospite, true);
			this.EconomiaAvviso(padrone, "Your ambassador did not leave in time: he is no longer neutral.");
			this.EconomiaAvviso(ospite, "The expelled ambassador is still in your land: you can attack him now.");
		}
		this.EconomiaAmbasciatoreCambia(ent, dati, ospite > 0 && !this.EconomiaBando(padrone, ospite) && !this.EconomiaSfiducia(padrone));
		dati.vicino = dati.neutrale && this.EconomiaAmbasciatoreVicino(ent, ospite);

		const proposta = dati.proposta;
		if (!proposta)
			continue;
		if (!dati.neutrale || !dati.vicino)
			this.EconomiaPropostaChiudi(dati, "The ambassador has left: the negotiation is over.");
		else if (proposta.scade <= this.economiaSecondo)
			this.EconomiaPropostaChiudi(dati, "No answer: the proposal has expired.");
		else if (!this.EconomiaAttivo(QueryPlayerIDInterface(proposta.tocca)))
			this.EconomiaAmbasciatoreComputer(ent, dati);
	}
};

Barter.prototype.EconomiaPropostaChiudi = function(dati, testo)
{
	const proposta = dati.proposta;
	if (!proposta)
		return;
	dati.proposta = null;
	if (testo)
		for (const giocatore of [proposta.da, proposta.a])
			this.EconomiaAvviso(giocatore, testo);
};

/** Quanti soldati ha un giocatore: serve solo alla risposta del computer. */
Barter.prototype.EconomiaContaSoldati = function(giocatore)
{
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore)
		.filter(ent => Engine.QueryInterface(ent, IID_UnitAI) && Engine.QueryInterface(ent, IID_Identity)?.HasClass("Soldier")).length;
};

/** Il computer accetta i doni; paga solo chi e' molto piu' forte, poco e di rado. */
Barter.prototype.EconomiaAmbasciatoreComputer = function(ent, dati)
{
	const regole = this.economiaAmbasciatoreDati;
	const proposta = dati.proposta;
	const computer = proposta.tocca;
	if (proposta.paga !== computer)
		return this.EconomiaPropostaAccetta(ent, dati);
	if (!this.economiaComputerPagato)
		this.economiaComputerPagato = {};
	const altro = proposta.da === computer ? proposta.a : proposta.da;
	const cassa = QueryPlayerIDInterface(computer).GetResourceCounts().denari;
	if (proposta.importo <= cassa * regole.computerParte &&
		!(this.economiaComputerPagato[computer] > this.economiaSecondo) &&
		this.EconomiaContaSoldati(altro) > this.EconomiaContaSoldati(computer) * regole.computerForza)
	{
		this.economiaComputerPagato[computer] = this.economiaSecondo + regole.computerAttesa;
		return this.EconomiaPropostaAccetta(ent, dati);
	}
	this.EconomiaPropostaChiudi(dati, "Proposal refused.");
};

/** Muove i denari: tutto o niente. */
Barter.prototype.EconomiaPropostaAccetta = function(ent, dati)
{
	const proposta = dati.proposta;
	const riceve = proposta.paga === proposta.da ? proposta.a : proposta.da;
	const cmpPaga = QueryPlayerIDInterface(proposta.paga);
	const cmpRiceve = QueryPlayerIDInterface(riceve);
	if (!cmpPaga || !cmpRiceve || cmpPaga.GetState() !== "active" || cmpRiceve.GetState() !== "active")
		return this.EconomiaPropostaChiudi(dati, "The negotiation is over.");
	if (cmpPaga.GetResourceCounts().denari < proposta.importo)
		return this.EconomiaPropostaChiudi(dati, "Deal cancelled: the payer does not have enough denarii.");
	cmpPaga.AddResource("denari", -proposta.importo);
	cmpRiceve.AddResource("denari", proposta.importo);
	dati.proposta = null;
	this.EconomiaAvviso(proposta.paga, "Deal made: you paid " + proposta.importo + " denarii to " + this.EconomiaNomeGiocatore(riceve) + ".");
	this.EconomiaAvviso(riceve, "Deal made: you received " + proposta.importo + " denarii from " + this.EconomiaNomeGiocatore(proposta.paga) + ".");
};

Barter.prototype.EconomiaImportoValido = function(importo)
{
	return Number.isInteger(importo) && importo > 0 && importo <= this.economiaAmbasciatoreDati.massimo;
};

/** Tutti gli ordini del giocatore. Ogni controllo si rifa' qui: l'interfaccia puo' essere in ritardo. */
Barter.prototype.EconomiaOrdineAmbasciatore = function(giocatore, ent, azione, importo, numero)
{
	const dati = this.economiaAmbasciatori && this.economiaAmbasciatori.get(ent);
	if (!dati || !(Engine.QueryInterface(ent, IID_Health)?.GetHitpoints() > 0))
		return;
	const mio = Engine.QueryInterface(ent, IID_Ownership).GetOwner() === giocatore;

	if (azione === "tradisci")
	{
		if (mio && !dati.traditore)
			this.EconomiaAmbasciatoreTradisce(ent, dati, giocatore);
		return;
	}
	if (azione === "espelli")
	{
		if (dati.neutrale && dati.ospite === giocatore && !dati.espulso)
		{
			dati.espulso = this.economiaSecondo + this.economiaAmbasciatoreDati.uscita;
			this.EconomiaPropostaChiudi(dati, "The ambassador was expelled: the negotiation is over.");
			this.EconomiaAvviso(dati.padrone, "Your ambassador was expelled: he has " + this.economiaAmbasciatoreDati.uscita + " seconds to leave, then he can be killed.");
			this.EconomiaAvviso(giocatore, "Ambassador expelled: he has " + this.economiaAmbasciatoreDati.uscita + " seconds to leave.");
		}
		return;
	}
	if (azione === "dai" || azione === "chiedi")
	{
		if (!mio || !dati.neutrale || !dati.vicino || dati.espulso || dati.proposta || !this.EconomiaImportoValido(importo))
			return;
		const cmpPlayer = QueryPlayerIDInterface(giocatore);
		if (azione === "dai" && cmpPlayer.GetResourceCounts().denari < importo)
			return this.EconomiaAvviso(giocatore, "Not enough denarii: you need " + importo + ".");
		this.EconomiaPropostaNuova(dati, giocatore, dati.ospite, azione === "dai" ? giocatore : dati.ospite, importo);
		return;
	}

	// Da qui in poi risponde solo chi e' di turno, e solo alla proposta che ha davvero visto.
	const proposta = dati.proposta;
	if (!proposta || proposta.numero !== numero)
		return;
	if (azione === "ritira" && proposta.da === giocatore)
		return this.EconomiaPropostaChiudi(dati, "Proposal withdrawn.");
	if (proposta.tocca !== giocatore)
		return;
	if (azione === "accetta")
		this.EconomiaPropostaAccetta(ent, dati);
	else if (azione === "rifiuta")
		this.EconomiaPropostaChiudi(dati, "Proposal refused.");
	else if (azione === "rilancia" && this.EconomiaImportoValido(importo) && importo !== proposta.importo)
		this.EconomiaPropostaNuova(dati, giocatore, proposta.da, proposta.paga, importo);
};

Barter.prototype.EconomiaPropostaNuova = function(dati, da, a, paga, importo)
{
	this.economiaProposteNumero = (this.economiaProposteNumero || 0) + 1;
	dati.proposta = { "numero": this.economiaProposteNumero, "da": da, "a": a, "tocca": a, "paga": paga,
		"importo": importo, "scade": this.economiaSecondo + this.economiaAmbasciatoreDati.scadenza };
	this.EconomiaAvviso(a, this.EconomiaNomeGiocatore(da) +
		(paga === da ? " offers you " : " asks you for ") + importo + " denarii. Answer in the negotiation window.");
};

Barter.prototype.EconomiaAmbasciatoreTradisce = function(ent, dati, giocatore)
{
	const regole = this.economiaAmbasciatoreDati;
	const ospite = dati.neutrale ? dati.ospite : 0;
	this.EconomiaPropostaChiudi(dati, "");
	dati.traditore = true;
	dati.vicino = false;
	dati.espulso = 0;
	this.EconomiaAmbasciatoreCambia(ent, dati, false);
	Engine.QueryInterface(ent, IID_StatusBars)?.RegenerateSprites();
	// Prima scappava se colpito; ora si difende.
	Engine.QueryInterface(ent, IID_UnitAI)?.SwitchToStance("defensive");
	if (!this.economiaSfiducia)
		this.economiaSfiducia = {};
	this.economiaSfiducia[giocatore] = this.economiaSecondo + regole.sfiducia;
	for (const scheda of this.EconomiaSchedeNobili(giocatore))
		scheda.umore = Math.max(0, this.EconomiaUmoreValore(scheda) - regole.scontento);
	this.EconomiaAvviso(giocatore, "Betrayal! Your ambassador can now attack and be killed. The nobles are disappointed and for " +
		regole.sfiducia / 60 + " minutes nobody receives your ambassadors.");
	if (ospite)
		this.EconomiaAvviso(ospite, "Betrayal! The ambassador of " + this.EconomiaNomeGiocatore(giocatore) + " is now an enemy: attack him!");
};

Barter.prototype.EconomiaSchedeNobili = function(giocatore)
{
	const schede = [];
	for (const [ent, scheda] of this.economiaUnita || [])
		if (scheda.nobile && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
			schede.push(scheda);
	return schede;
};

/** Quello che l'interfaccia mostra di un ambasciatore. Solo lettura. */
Barter.prototype.EconomiaStatoAmbasciatore = function(ent)
{
	const dati = this.economiaAmbasciatori && this.economiaAmbasciatori.get(ent);
	if (!dati)
		return null;
	const adesso = this.economiaSecondo;
	return { "ent": ent, "padrone": dati.padrone, "neutrale": dati.neutrale, "traditore": dati.traditore, "ospite": dati.ospite,
		"vicino": dati.vicino, "espulso": dati.espulso ? Math.max(0, dati.espulso - adesso) : 0,
		"proposta": dati.proposta ? Object.assign({}, dati.proposta, { "resta": Math.max(0, dati.proposta.scade - adesso) }) : null };
};

/** Le trattative che riguardano un giocatore: i suoi ambasciatori e quelli ospiti. Solo lettura. */
Barter.prototype.EconomiaTrattative = function(giocatore)
{
	const elenco = [];
	for (const [ent, dati] of this.economiaAmbasciatori || [])
		if (!dati.traditore && (dati.padrone === giocatore || dati.neutrale && dati.ospite === giocatore))
			elenco.push(this.EconomiaStatoAmbasciatore(ent));
	return { "massimo": this.economiaAmbasciatoreDati.massimo,
		"cassa": elenco.length ? Math.floor(QueryPlayerIDInterface(giocatore)?.GetResourceCounts().denari || 0) : 0, "elenco": elenco };
};
