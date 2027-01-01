// Mod economia: rivolte, doni, titolo di nobile e fondazione dei nuovi centri cittadini.

const ECONOMIA_RIVOLTA_SOTTO = 20;
const ECONOMIA_RIVOLTA_GIORNI = 3;        // giorni per rimediare dopo l'avviso
const ECONOMIA_SE_NE_VANNO = ["civile", "fante", "cavaliere", "campione"];
const ECONOMIA_DONO = 50;
const ECONOMIA_DONO_UMORE = 10;           // vale una volta al giorno per persona
const ECONOMIA_TITOLO_PATRIMONIO = 600;
const ECONOMIA_TITOLO_PREZZO = 300;
// Tutti i modelli che il gioco deriva dal centro cittadino.
const ECONOMIA_CENTRI = /\/(civil_centre|military_colony|crannog|encampment)$/;

/** Dopo il passo giornaliero dell'umore. Restituisce true se la persona se n'e' andata. */
Barter.prototype.EconomiaRivolta = function(giocatore, ent, scheda)
{
	if (this.EconomiaUmoreValore(scheda) >= ECONOMIA_RIVOLTA_SOTTO)
	{
		delete scheda.rivolta;
		return false;
	}
	// Il nobile non se ne va: si ribella. Eroi e notabili senza titolo per ora restano.
	if (!scheda.nobile && (scheda.carriera === "notabile" || ECONOMIA_SE_NE_VANNO.indexOf(this.EconomiaCategoria(ent)) === -1))
		return false;
	if (scheda.rivolta === undefined)
	{
		scheda.rivolta = 0;
		// Con tanti in rivolta insieme basta un avviso ogni tanto: il conto arriva a fine giornata.
		if (scheda.nobile)
			this.EconomiaAvviso(giocatore, "The noble " + scheda.nome + " is in revolt: in " + ECONOMIA_RIVOLTA_GIORNI +
				" days becomes your enemy with their guards.");
		else if (this.economiaUltimoAllarme === undefined || this.economiaSecondo - this.economiaUltimoAllarme >= 20)
		{
			this.economiaUltimoAllarme = this.economiaSecondo;
			this.EconomiaAvviso(giocatore, scheda.nome + " is in revolt: you have " + ECONOMIA_RIVOLTA_GIORNI + " days to fix it.");
		}
		return false;
	}
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (++scheda.rivolta < ECONOMIA_RIVOLTA_GIORNI || !cmpPosition || !cmpPosition.IsInWorld())
		return false;
	if (scheda.nobile)
	{
		this.EconomiaRibellione(giocatore, ent, scheda);
		return true;
	}
	this.EconomiaAvviso(giocatore, scheda.nome + " has left out of discontent.");
	this.economiaUnita.delete(ent);
	Engine.DestroyEntity(ent);
	return true;
};

/** La scheda di una propria persona presente sul campo, altrimenti null. */
Barter.prototype.EconomiaMiaPersona = function(giocatore, ent)
{
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpOwnership || cmpOwnership.GetOwner() !== giocatore || !cmpPosition || !cmpPosition.IsInWorld() ||
		!this.EconomiaHaUmore(ent))
		return null;
	return this.economiaUnita && this.economiaUnita.get(ent) || null;
};

Barter.prototype.EconomiaUmoreAggiungi = function(ent, scheda, punti)
{
	scheda.umore = Math.min(100, this.EconomiaUmoreValore(scheda) + punti);
	if (scheda.umore >= ECONOMIA_RIVOLTA_SOTTO)
		delete scheda.rivolta;
	this.EconomiaUmoreMostra(ent);
};

/** Il giocatore dona denari della cassa alle persone scelte. */
Barter.prototype.EconomiaDona = function(giocatore, unita)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	const giorno = Math.floor(this.economiaSecondo / 60);
	for (const ent of unita)
	{
		const scheda = this.EconomiaMiaPersona(giocatore, ent);
		if (!scheda || scheda.re || this.EconomiaCategoria(ent) === "schiavo")
			continue;
		if (cmpPlayer.GetResourceCounts().denari < ECONOMIA_DONO)
			return this.EconomiaAvviso(giocatore, "Not enough denarii to give " + ECONOMIA_DONO + ".");
		this.EconomiaSegna(cmpPlayer, "doni", ECONOMIA_DONO);
		cmpPlayer.AddResource("denari", -ECONOMIA_DONO);
		scheda.borsa += ECONOMIA_DONO;
		if (scheda.giornoDono !== giorno)
		{
			scheda.giornoDono = giorno;
			this.EconomiaUmoreAggiungi(ent, scheda, ECONOMIA_DONO_UMORE);
		}
	}
};

/** Il titolo di nobile: chi e' gia' notabile e ricco puo' comprarlo. Solo lettura. */
Barter.prototype.EconomiaTitolo = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const aspirante = !!scheda && scheda.carriera === "notabile" && !scheda.nobile;
	return {
		"nobile": !!(scheda && scheda.nobile),
		"carica": scheda && scheda.nobile ? this.EconomiaCaricaDi(Engine.QueryInterface(ent, IID_Ownership)?.GetOwner(), ent) || "" : "",
		"aspiraTitolo": aspirante,
		"puoTitolo": aspirante && scheda.borsa >= ECONOMIA_TITOLO_PREZZO &&
			this.EconomiaPatrimonio(ent) >= ECONOMIA_TITOLO_PATRIMONIO,
		"titoloPatrimonio": ECONOMIA_TITOLO_PATRIMONIO,
		"titoloPrezzo": ECONOMIA_TITOLO_PREZZO,
		"dono": ECONOMIA_DONO,
		"inRivolta": scheda && scheda.rivolta !== undefined ? ECONOMIA_RIVOLTA_GIORNI - scheda.rivolta : 0
	};
};

Barter.prototype.EconomiaCompraTitolo = function(giocatore, unita)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	for (const ent of unita)
	{
		const scheda = this.EconomiaMiaPersona(giocatore, ent);
		if (!scheda || !this.EconomiaTitolo(ent).puoTitolo)
			continue;
		scheda.borsa -= ECONOMIA_TITOLO_PREZZO;
		this.EconomiaSegna(cmpPlayer, "titoli", ECONOMIA_TITOLO_PREZZO);
		cmpPlayer.AddResource("denari", ECONOMIA_TITOLO_PREZZO);
		scheda.nobile = true;
		this.EconomiaUmoreAggiungi(ent, scheda, ECONOMIA_DONO_UMORE);
		this.EconomiaAvviso(giocatore, scheda.nome + " has bought the noble title and founds the " +
			this.EconomiaNomeCasata(this.EconomiaCasata(scheda)) + ": can now found city centres.");
	}
};

Barter.prototype.EconomiaEModelloCentro = function(modello)
{
	return ECONOMIA_CENTRI.test(modello);
};

Barter.prototype.EconomiaContaCentri = function(unita)
{
	return unita.filter(ent => Engine.QueryInterface(ent, IID_Identity)?.HasClass("CivCentre")).length;
};

/**
 * Un nuovo centro lo fonda un nobile; chi e' rimasto senza centri lo puo' far ricostruire a chiunque.
 * Il computer avversario segue le regole normali del gioco. Solo lettura.
 */
Barter.prototype.EconomiaPuoFondare = function(giocatore, unita, centri)
{
	const cmpPlayer = giocatore > 0 && QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return true;
	if (unita.some(ent => this.economiaUnita && this.economiaUnita.get(ent)?.nobile))
		return true;
	if (centri === undefined)
		centri = this.EconomiaContaCentri(Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore));
	return !centri;
};
