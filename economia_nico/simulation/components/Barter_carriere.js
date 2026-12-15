// Mod economia: carriere. Il mestiere dipende da quanto un uomo possiede.
// Mercante e notabile si diventa solo con l'autorizzazione del giocatore.

const ECONOMIA_SOGLIA_MERCANTE = 150;     // patrimonio = borsa + prezzo delle quote
const ECONOMIA_SOGLIA_NOTABILE = 400;
const ECONOMIA_BONUS_NOTABILE = 0.2;      // tasse in piu' (denari nuovi) per ogni notabile
const ECONOMIA_NOTABILI_CHE_CONTANO = 5;
const ECONOMIA_PREMIO_MERCANTE = 0.1;     // parte del guadagno di un viaggio che va a chi lo fa
const ECONOMIA_CON_CARRIERA = ["civile", "fante", "cavaliere", "campione"];

Barter.prototype.EconomiaPatrimonio = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	return (scheda ? scheda.borsa : 0) + this.EconomiaValoreQuote(ent);
};

/** Il modello del mercante per la civilta' dell'unita'; null se non c'e' o lo e' gia'. */
Barter.prototype.EconomiaModelloMercante = function(ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity || cmpIdentity.HasClass("Trader"))
		return null;
	const modello = "units/" + cmpIdentity.GetCiv() + "/support_trader";
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).TemplateExists(modello) ? modello : null;
};

/** Mestiere attuale e carriere aperte a un'unita'. Solo lettura. */
Barter.prototype.EconomiaCarriera = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const carriera = scheda && scheda.carriera || "";
	const patrimonio = this.EconomiaPatrimonio(ent);
	const ammessa = !(scheda && scheda.mercenario) && ECONOMIA_CON_CARRIERA.indexOf(this.EconomiaCategoria(ent)) !== -1;
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	let mestiere = "Worker";
	if (this.EconomiaCategoria(ent) === "schiavo")
		mestiere = "Slave";
	else if (scheda && scheda.mercenario)
		mestiere = "Mercenary";
	else if (carriera === "notabile")
		mestiere = scheda.nobile ? "Noble" : "Notable";
	else if (carriera === "mercante" || cmpIdentity && cmpIdentity.HasClass("Trader"))
		mestiere = "Merchant";
	else if (scheda && scheda.officina)
		mestiere = "Artisan";
	else if (this.EconomiaQuoteDi(ent))
		mestiere = "Owner";
	else if (scheda && !scheda.borsa)
		mestiere = "Penniless";
	return {
		"mestiere": mestiere,
		"carriera": carriera,
		"patrimonio": patrimonio,
		"puoMercante": ammessa && !carriera && patrimonio >= ECONOMIA_SOGLIA_MERCANTE && !!this.EconomiaModelloMercante(ent),
		"puoNotabile": (ammessa || (!(scheda && scheda.mercenario) && this.EconomiaCategoria(ent) === "eroe")) && carriera !== "notabile" && patrimonio >= ECONOMIA_SOGLIA_NOTABILE,
		"sogliaMercante": ECONOMIA_SOGLIA_MERCANTE,
		"sogliaNotabile": ECONOMIA_SOGLIA_NOTABILE
	};
};

/** Il notabile e il nobile combattono come tutti: toglie il vecchio divieto da chi lo aveva (partite iniziate con una versione precedente). */
Barter.prototype.EconomiaEffettiCarriera = function(ent, scheda)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	if (cmpModifiersManager.HasAnyModifier("EconomiaNotabile", ent))
		cmpModifiersManager.RemoveAllModifiers("EconomiaNotabile", ent);
};

/** Ordine del giocatore: "mercante", "notabile" oppure "torna" al mestiere di prima. */
Barter.prototype.EconomiaCambiaMestiere = function(giocatore, unita, ruolo)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	for (const ent of unita)
	{
		const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		const scheda = this.economiaUnita && this.economiaUnita.get(ent);
		if (!scheda || !cmpOwnership || cmpOwnership.GetOwner() !== giocatore || !cmpPosition || !cmpPosition.IsInWorld())
			continue;
		const stato = this.EconomiaCarriera(ent);
		if (ruolo === "notabile" && stato.puoNotabile)
		{
			scheda.carriera = "notabile";
			this.EconomiaEffettiCarriera(ent, scheda);
			this.EconomiaAvviso(giocatore, scheda.nome + " is now a notable.");
		}
		else if (ruolo === "mercante" && stato.puoMercante)
		{
			scheda.origine = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).GetCurrentTemplateName(ent);
			scheda.carriera = "mercante";
			const nuova = ChangeEntityTemplate(ent, this.EconomiaModelloMercante(ent));
			if (nuova === INVALID_ENTITY)
				delete scheda.carriera;
			else
				this.EconomiaAvviso(giocatore, scheda.nome + " is now a merchant.");
		}
		else if (ruolo === "torna" && scheda.carriera)
			this.EconomiaTornaIndietro(giocatore, ent, scheda);
	}
};

Barter.prototype.EconomiaTornaIndietro = function(giocatore, ent, scheda)
{
	const origine = scheda.origine;
	delete scheda.carriera;
	delete scheda.origine;
	delete scheda.nobile;
	this.EconomiaEffettiCarriera(ent, scheda);
	this.EconomiaAvviso(giocatore, scheda.nome + " goes back to their previous trade.");
	if (origine)
		ChangeEntityTemplate(ent, origine);
};

/** Una volta al secondo: chi perde tutto torna indietro (il nobile no: il titolo resta); si avvisa chi puo' fare carriera. */
Barter.prototype.EconomiaControllaCarriera = function(giocatore, ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	if (!scheda)
		return;
	const stato = this.EconomiaCarriera(ent);
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (scheda.carriera && !scheda.nobile && !stato.patrimonio && cmpPosition && cmpPosition.IsInWorld())
	{
		this.EconomiaTornaIndietro(giocatore, ent, scheda);
		return;
	}
	for (const [puo, chiave, testo] of [[stato.puoMercante, "dettoMercante", "mercante"], [stato.puoNotabile, "dettoNotabile", "notabile"]])
		if (puo && !scheda[chiave])
		{
			scheda[chiave] = true;
			this.EconomiaAvviso(giocatore, scheda.nome + " has enough to become " + testo + ": select them to authorise it.");
		}
};

/** Quanti notabili ha il giocatore (si ricalcola una volta al secondo). */
Barter.prototype.EconomiaContaNotabili = function(giocatore, unita)
{
	if (!this.economiaNotabili)
		this.economiaNotabili = new Map();
	this.economiaNotabili.set(giocatore, unita.filter(ent =>
		this.economiaUnita && this.economiaUnita.get(ent)?.carriera === "notabile").length);
};

/** I notabili fanno entrare in cassa qualcosa in piu' su ogni tassa. */
Barter.prototype.EconomiaBonusNotabili = function(cmpPlayer, tassa)
{
	const quanti = Math.min(ECONOMIA_NOTABILI_CHE_CONTANO,
		this.economiaNotabili && this.economiaNotabili.get(cmpPlayer.GetPlayerID()) || 0);
	if (!quanti || !tassa)
		return;
	const extra = this.EconomiaInteri(this.EconomiaCassa(cmpPlayer), "restoNotabili", tassa * ECONOMIA_BONUS_NOTABILE * quanti);
	this.EconomiaSegna(cmpPlayer, "notabili", extra);
	cmpPlayer.AddResource("denari", extra);
};

/** Chi porta a termine un viaggio commerciale riceve un premio dalla cassa. */
Barter.prototype.EconomiaPremioViaggio = function(cmpPlayer, ent, guadagno)
{
	const categoria = this.EconomiaCategoria(ent);
	if (!categoria || !this.ECONOMIA_CATEGORIE[categoria].paga)
		return;
	const scheda = this.EconomiaScheda(cmpPlayer, ent, categoria);
	const premio = Math.min(this.EconomiaInteri(scheda, "restoPremio", guadagno * ECONOMIA_PREMIO_MERCANTE),
		Math.floor(cmpPlayer.GetResourceCounts().denari));
	if (premio <= 0)
		return;
	this.EconomiaSegna(cmpPlayer, "cottimo", premio);
	cmpPlayer.AddResource("denari", -premio);
	scheda.borsa += premio;
	scheda.cottimo = (scheda.cottimo || 0) + premio;
	scheda.cottimoOggi = (scheda.cottimoOggi || 0) + premio;
};
