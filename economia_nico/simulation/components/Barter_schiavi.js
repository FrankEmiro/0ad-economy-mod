// Mod economia: gli schiavi di un nobile. Li compra con la sua borsa e li mantiene;
// meta' del valore di cio' che consegnano va a lui. Chi ha fame scappa o si ribella.

const ECONOMIA_SCHIAVO_PREZZO = 40;
const ECONOMIA_SCHIAVO_FAME = 2;           // giorni di fame di fila che portano alla fuga
const ECONOMIA_SCHIAVO_UMORE_LIBERATO = 20;
Barter.prototype.ECONOMIA_SCHIAVO_PARTE = 0.5;   // parte del raccolto pagata al padrone

Barter.prototype.EconomiaModelloCivilta = function(ent, nome)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity)
		return null;
	const modello = "units/" + cmpIdentity.GetCiv() + "/" + nome;
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).TemplateExists(modello) ? modello : null;
};

/** Dati per l'interfaccia: se un nobile puo' comprare uno schiavo. Solo lettura. */
Barter.prototype.EconomiaSchiavitu = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const nobile = !!(scheda && scheda.nobile);
	return {
		"puoSchiavo": nobile && !this.EconomiaLegge(Engine.QueryInterface(ent, IID_Ownership).GetOwner(), "liberta") && scheda.borsa >= ECONOMIA_SCHIAVO_PREZZO &&
			this.EconomiaSudditiDi(ent).length < this.EconomiaMassimoSudditi(ent) &&
			!!this.EconomiaModelloCivilta(ent, "economia_schiavo"),
		"schiavoPrezzo": ECONOMIA_SCHIAVO_PREZZO,
		"benNutrito": !!scheda && this.EconomiaBenNutrito(scheda),
		"inFuga": !!scheda && scheda.fuga !== undefined,
		"feudi": nobile ? this.EconomiaFeudiDi(ent) : 0,
		"centriOrfani": nobile ? this.EconomiaCentriOrfani(Engine.QueryInterface(ent, IID_Ownership).GetOwner()).length : 0,
		"fortezze": nobile ? this.EconomiaPossedimentiDi(ent, "fortezza") : 0,
		"ville": nobile ? this.EconomiaPossedimentiDi(ent, "villa") : 0
	};
};

/** Ordine del giocatore: il nobile compra uno schiavo; i denari vanno dalla sua borsa alla cassa. */
Barter.prototype.EconomiaCompraSchiavo = function(giocatore, ent)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	const padrone = this.EconomiaMiaPersona(giocatore, ent);
	if (!padrone || !padrone.nobile)
		return;
	if (this.EconomiaLegge(giocatore, "liberta"))
		return this.EconomiaAvviso(giocatore, "The law has freed the slaves: they cannot be bought.");
	if (this.EconomiaSudditiDi(ent).length >= this.EconomiaMassimoSudditi(ent))
		return this.EconomiaAvviso(giocatore, padrone.nome + " already has " + this.EconomiaMassimoSudditi(ent) + " subjects.");
	if (padrone.borsa < ECONOMIA_SCHIAVO_PREZZO)
		return this.EconomiaAvviso(giocatore, padrone.nome + " does not have " + ECONOMIA_SCHIAVO_PREZZO + " denarii in their purse.");
	const modello = this.EconomiaModelloCivilta(ent, "economia_schiavo");
	if (!modello)
		return;
	const nuovo = Engine.AddEntity(modello);
	const qui = Engine.QueryInterface(ent, IID_Position).GetPosition2D();
	Engine.QueryInterface(nuovo, IID_Position).JumpTo(qui.x, qui.y);
	Engine.QueryInterface(nuovo, IID_Ownership).SetOwner(giocatore);

	padrone.borsa -= ECONOMIA_SCHIAVO_PREZZO;
	// Il Re paga con la cassa (la sua borsa): i denari non tornano in cassa.
	if (!padrone.re)
	{
		this.EconomiaSegna(cmpPlayer, "titoli", ECONOMIA_SCHIAVO_PREZZO);
		cmpPlayer.AddResource("denari", ECONOMIA_SCHIAVO_PREZZO);
	}
	const scheda = this.EconomiaScheda(cmpPlayer, nuovo, "schiavo");
	scheda.signore = ent;
	scheda.legame = "schiavo";
	this.EconomiaAvviso(giocatore, padrone.nome + " buys a slave: " + scheda.nome + ".");
};

/** Ben nutrito: ha mangiato e non e' a razione scarsa. Solo cosi' difende il padrone. */
Barter.prototype.EconomiaBenNutrito = function(scheda)
{
	return !scheda.senzaCibo && scheda.razione !== "scarsa" && scheda.fuga === undefined;
};

Barter.prototype.EconomiaSchiavoDisperato = function(scheda)
{
	return scheda.senzaCibo >= ECONOMIA_SCHIAVO_FAME || this.EconomiaUmoreValore(scheda) < 20;
};

/**
 * Il passo di un giorno. Un giorno di avviso, poi lo schiavo disperato scappa da solo;
 * se con lo stesso padrone ce ne sono almeno due, si ribellano insieme.
 * Restituisce true se non e' piu' dei nostri.
 */
Barter.prototype.EconomiaGiornoSchiavo = function(giocatore, ent, scheda)
{
	if (!this.EconomiaSchiavoDisperato(scheda))
	{
		delete scheda.fuga;
		return false;
	}
	if (scheda.fuga === undefined)
	{
		scheda.fuga = true;
		this.EconomiaAvviso(giocatore, "The slave " + scheda.nome + " has had enough: you have one day to fix it.");
		return false;
	}
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return false;
	const insieme = this.EconomiaSudditiDi(scheda.signore).filter(([altro, s]) => {
		const la = s.legame === "schiavo" && this.EconomiaSchiavoDisperato(s) && Engine.QueryInterface(altro, IID_Position);
		return !!la && la.IsInWorld();
	});
	if (insieme.length < 2)
	{
		this.EconomiaAvviso(giocatore, "The slave " + scheda.nome + " has run away.");
		this.economiaUnita.delete(ent);
		Engine.DestroyEntity(ent);
		return true;
	}
	this.EconomiaAvviso(giocatore, "The slaves rebel together: " + insieme.length + "!");
	for (const [ribelle, s] of insieme)
	{
		this.EconomiaSciogli(ribelle, s);
		this.EconomiaPassaAiRibelli(ribelle, s);
	}
	return true;
};

Barter.prototype.EconomiaSchiavoSenzaPadrone = function(giocatore, ent, scheda)
{
	this.EconomiaSciogli(ent, scheda);
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!cmpPosition || !cmpPosition.IsInWorld())
		return;
	const signore = this.EconomiaSignoreLibero(giocatore, ent);
	if (signore === null)
		return this.EconomiaLibera(giocatore, ent, scheda);
	scheda.signore = signore;
	scheda.legame = "schiavo";
	this.EconomiaAvviso(giocatore, "The slave " + scheda.nome + " passes to " + this.economiaUnita.get(signore).nome + ".");
};

/** Lo schiavo diventa un civile libero, pagato dalla cassa come gli altri. */
Barter.prototype.EconomiaLibera = function(giocatore, ent, scheda)
{
	const modello = this.EconomiaModelloCivilta(ent, "support_civilian");
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!modello || !cmpPosition || !cmpPosition.IsInWorld())
		return;
	this.EconomiaSciogli(ent, scheda);
	delete scheda.fuga;
	scheda.umore = Math.min(100, this.EconomiaUmoreValore(scheda) + ECONOMIA_SCHIAVO_UMORE_LIBERATO);
	// La scheda (nome, umore) segue la nuova unita' con l'avviso di sostituzione del gioco.
	if (ChangeEntityTemplate(ent, modello) !== INVALID_ENTITY)
		this.EconomiaAvviso(giocatore, scheda.nome + " is free: now a civilian.");
};
