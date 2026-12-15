// Mod economia: le leggi. Si approvano e si tolgono dalla linguetta Politica, una volta al giorno per legge.
// Nello stato si tengono solo dati semplici, cosi' il salvataggio del gioco li conserva.

const ECONOMIA_LEGGI = {
	"pane":     { "nome": "Free bread" },
	"leva":     { "nome": "Compulsory conscription" },
	"liberta":  { "nome": "Freedom for slaves" }
};
const ECONOMIA_LEGGE_ATTESA = 60;          // secondi (un giorno) prima di poter cambiare di nuovo
const ECONOMIA_PANE_UMORE = 12;            // popolo
const ECONOMIA_LEVA_SCONTO = 0.75;         // costo dei soldati
const ECONOMIA_LEVA_UMORE = -12;           // lavoratori
const ECONOMIA_LIBERTA_UMORE = 8;          // popolo
const ECONOMIA_LIBERTA_NOBILI = -25;

/** Vero se la legge e' in vigore. Solo lettura. */
Barter.prototype.EconomiaLegge = function(giocatore, legge)
{
	const leggi = this.economiaLeggi && this.economiaLeggi.get(giocatore);
	return !!leggi && !!leggi[legge] && leggi[legge].attiva;
};

/** Secondi che mancano prima di poter cambiare una legge. Solo lettura. */
Barter.prototype.EconomiaLeggeAttesa = function(giocatore, legge)
{
	const leggi = this.economiaLeggi && this.economiaLeggi.get(giocatore);
	if (!leggi || !leggi[legge])
		return 0;
	return Math.max(0, leggi[legge].quando + ECONOMIA_LEGGE_ATTESA - (this.economiaSecondo || 0));
};

/** Ordine del giocatore: approvare o togliere una legge. */
Barter.prototype.EconomiaCambiaLegge = function(giocatore, legge, attiva)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !ECONOMIA_LEGGI.hasOwnProperty(legge) ||
		this.EconomiaLegge(giocatore, legge) === !!attiva || this.EconomiaLeggeAttesa(giocatore, legge))
		return;
	if (!this.economiaLeggi)
		this.economiaLeggi = new Map();
	if (!this.economiaLeggi.has(giocatore))
		this.economiaLeggi.set(giocatore, {});
	this.economiaLeggi.get(giocatore)[legge] = { "attiva": !!attiva, "quando": this.economiaSecondo || 0 };
	this.EconomiaAvviso(giocatore, (attiva ? "New law: " : "Law repealed: ") + ECONOMIA_LEGGI[legge].nome.toLowerCase() + ".");
	this.EconomiaLeggiSecondo(giocatore);
};

/** Una volta al secondo: lo sconto della leva e gli schiavi da liberare. */
Barter.prototype.EconomiaLeggiSecondo = function(giocatore)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	const proprietario = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetPlayerByID(giocatore);
	const leva = this.EconomiaLegge(giocatore, "leva");
	const presente = cmpModifiersManager.HasAnyModifier("EconomiaLeva", proprietario);
	if (leva && !presente)
	{
		const modifiche = {};
		for (const risorsa of ["food", "wood", "stone", "metal"])
			modifiche["Cost/Resources/" + risorsa] = [{ "affects": ["Soldier"], "multiply": ECONOMIA_LEVA_SCONTO }];
		cmpModifiersManager.AddModifiers("EconomiaLeva", modifiche, proprietario);
	}
	else if (!leva && presente)
		cmpModifiersManager.RemoveAllModifiers("EconomiaLeva", proprietario);

	if (!this.EconomiaLegge(giocatore, "liberta") || !this.economiaUnita)
		return;
	// Prima si raccolgono, poi si liberano: liberare cambia l'elenco.
	const schiavi = [];
	for (const [ent, scheda] of this.economiaUnita)
		if (this.EconomiaCategoria(ent) === "schiavo" &&
			Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
			schiavi.push([ent, scheda]);
	for (const [ent, scheda] of schiavi)
		this.EconomiaLibera(giocatore, ent, scheda);
};

/** Quanto pesano le leggi sulla contentezza di una persona. Solo lettura. */
Barter.prototype.EconomiaMotiviLeggi = function(giocatore, ent, scheda, schiavo)
{
	const motivi = [];
	if (scheda.nobile)
	{
		if (this.EconomiaLegge(giocatore, "liberta"))
			motivi.push(["slaves freed by law", ECONOMIA_LIBERTA_NOBILI]);
		return motivi;
	}
	if (schiavo)
		return motivi;
	if (this.EconomiaLegge(giocatore, "pane"))
		motivi.push(["free bread", ECONOMIA_PANE_UMORE]);
	if (this.EconomiaLegge(giocatore, "liberta"))
		motivi.push(["no more slaves", ECONOMIA_LIBERTA_UMORE]);
	if (this.EconomiaLegge(giocatore, "leva") && this.EconomiaGruppoTassa(ent, this.EconomiaCategoria(ent)) === "lavoratori")
		motivi.push(["compulsory conscription", ECONOMIA_LEVA_UMORE]);
	return motivi;
};

/** Con il pane gratis il popolo mangia dalle scorte senza pagare. Restituisce la quantita' ottenuta. */
Barter.prototype.EconomiaPaneGratis = function(cmpPlayer, quantita)
{
	const dato = Math.max(0, Math.min(quantita, Math.floor(cmpPlayer.GetResourceCounts().food)));
	cmpPlayer.AddResource("food", -dato);
	return dato;
};

/** Dati per la linguetta Politica. Solo lettura. */
Barter.prototype.EconomiaStatoLeggi = function(giocatore)
{
	return Object.keys(ECONOMIA_LEGGI).map(id =>
		({ "id": id, "attiva": this.EconomiaLegge(giocatore, id), "attesa": this.EconomiaLeggeAttesa(giocatore, id) }));
};
