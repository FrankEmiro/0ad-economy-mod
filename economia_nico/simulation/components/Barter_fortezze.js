// Mod economia: fortezze e ville dei nobili. Le costruisce solo un nobile (come i centri cittadini)
// e restano suo possedimento, come il feudo (vedi Barter_feudo.js: stessa mappa economiaFeudi).
// I soldati addestrati in una fortezza e gli schiavi della villa giurano fedelta' al nobile e
// contano tra i suoi sudditi (guardie e schiavi). Ogni fortezza e ogni villa alzano il massimo dei sudditi.
// La villa e' un edificio nuovo, uguale per tutte le civilta', composto da una casa grande
// con torri e mura del gioco disposte intorno (solo da vedere).

const ECONOMIA_FORTEZZE = /\/(fortress|fortress_old)$/;
const ECONOMIA_VILLA = /\/economia_villa$/;
const ECONOMIA_SUDDITI_BASE = 20;
const ECONOMIA_SUDDITI_TETTO = 50;
const ECONOMIA_SUDDITI_PER_FORTEZZA = 10;
const ECONOMIA_SUDDITI_PER_VILLA = 5;
const ECONOMIA_FORTEZZA_SOLDATI = "units/{civ}/infantry_clubman units/{civ}/infantry_spearman_b units/{civ}/infantry_pikeman_b " +
	"units/{civ}/infantry_maceman_b units/{civ}/infantry_axeman_b units/{civ}/infantry_swordsman_b " +
	"units/{civ}/infantry_javelineer_b units/{civ}/infantry_slinger_b units/{civ}/infantry_archer_b";
const ECONOMIA_FEDELI_ATTESA = 30;        // secondi per aspettare che la scheda del nuovo uomo esista

// Pezzi della villa: [modello, x, z, giro], x e z in metri dal centro, giro in quarti di giro.
// Misure dei pezzi (mura del gioco): torre 9.3 m, muro corto 12.4 m. Il fronte (lato -z) resta aperto.
const ECONOMIA_VILLA_PEZZI = [
	["torre", -11.5, -11.5, 0], ["torre", 11.5, -11.5, 0], ["torre", -11.5, 11.5, 0], ["torre", 11.5, 11.5, 0],
	["muro", 0, 11.5, 0], ["muro", -11.5, 0, 1], ["muro", 11.5, 0, 1]
];

Barter.prototype.EconomiaEModelloFortezza = function(modello)
{
	return ECONOMIA_FORTEZZE.test(modello);
};

Barter.prototype.EconomiaEModelloVilla = function(modello)
{
	return ECONOMIA_VILLA.test(modello);
};

/** Il tipo di un possedimento: "centro", "fortezza", "villa" o "". Solo lettura. */
Barter.prototype.EconomiaTipoPossedimento = function(ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity)
		return "";
	return cmpIdentity.HasClass("EconomiaVilla") ? "villa" : cmpIdentity.HasClass("Fortress") ? "fortezza" :
		cmpIdentity.HasClass("CivCentre") ? "centro" : "";
};

/** Quanti possedimenti di un tipo ha un nobile. Solo lettura. */
Barter.prototype.EconomiaPossedimentiDi = function(nobile, tipo)
{
	let quanti = 0;
	if (this.economiaFeudi)
		for (const [ent, signore] of this.economiaFeudi)
			if (signore === nobile && this.EconomiaTipoPossedimento(ent) === tipo)
				++quanti;
	return quanti;
};

/** Quanti sudditi puo' avere un nobile: di base 20 (al massimo 50), piu' quelli delle sue fortezze e ville. */
Barter.prototype.EconomiaMassimoSudditi = function(nobile)
{
	return Math.min(ECONOMIA_SUDDITI_TETTO, ECONOMIA_SUDDITI_BASE + ECONOMIA_SUDDITI_PER_FORTEZZA * this.EconomiaPossedimentiDi(nobile, "fortezza") +
		ECONOMIA_SUDDITI_PER_VILLA * this.EconomiaPossedimentiDi(nobile, "villa"));
};

/** Un uomo appena addestrato in una fortezza o villa di un nobile: dovra' giurargli fedelta'. */
Barter.prototype.EconomiaFedele = function(ent, nobile)
{
	if (!this.economiaFedeli)
		this.economiaFedeli = new Map();
	this.economiaFedeli.set(ent, { "nobile": nobile, "scade": this.economiaSecondo + ECONOMIA_FEDELI_ATTESA });
};

/**
 * Una volta al secondo: la fortezza di un nobile addestra anche fanti semplici (come la caserma);
 * il gioco non ne da' alle fortezze. Si usa lo stesso meccanismo delle tecnologie (modifica all'elenco).
 */
Barter.prototype.EconomiaFortezzeSoldati = function()
{
	if (!this.economiaFortezzeSoldati)
		this.economiaFortezzeSoldati = new Set();
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	for (const ent of this.economiaFortezzeSoldati)
		if (!this.economiaFeudi || !this.economiaFeudi.has(ent) || !Engine.QueryInterface(ent, IID_Identity))
		{
			this.economiaFortezzeSoldati.delete(ent);
			if (Engine.QueryInterface(ent, IID_Identity))
				cmpModifiersManager.RemoveAllModifiers("EconomiaFortezza", ent);
		}
	if (!this.economiaFeudi)
		return;
	for (const ent of this.economiaFeudi.keys())
		if (!this.economiaFortezzeSoldati.has(ent) && this.EconomiaTipoPossedimento(ent) === "fortezza" &&
			!Engine.QueryInterface(ent, IID_Foundation) && Engine.QueryInterface(ent, IID_Trainer))
		{
			this.economiaFortezzeSoldati.add(ent);
			cmpModifiersManager.AddModifiers("EconomiaFortezza",
				{ "Trainer/Entities/_string": [{ "affects": ["Fortress"], "tokens": ECONOMIA_FORTEZZA_SOLDATI }] }, ent);
		}
};

/** Una volta al secondo: i nuovi uomini diventano guardie (soldati) o schiavi (villa) del nobile. */
Barter.prototype.EconomiaFedeliSecondo = function()
{
	if (!this.economiaFedeli)
		return;
	for (const [ent, dati] of this.economiaFedeli)
	{
		const scheda = this.economiaUnita && this.economiaUnita.get(ent);
		const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
		if (!Engine.QueryInterface(ent, IID_Identity) || !cmpOwnership || this.economiaSecondo > dati.scade)
		{
			this.economiaFedeli.delete(ent);
			continue;
		}
		if (!scheda)
			continue;
		this.economiaFedeli.delete(ent);
		const giocatore = cmpOwnership.GetOwner();
		const signore = this.EconomiaSignore(giocatore, dati.nobile);
		if (!signore || scheda.signore !== undefined)
			continue;
		if (this.EconomiaSudditiDi(dati.nobile).length >= this.EconomiaMassimoSudditi(dati.nobile))
		{
			this.EconomiaAvviso(giocatore, scheda.nome + " stays in the treasury's service: " + signore.nome + " already has many subjects.");
			continue;
		}
		if (this.EconomiaCategoria(ent) === "schiavo")
		{
			scheda.signore = dati.nobile;
			scheda.legame = "schiavo";
			this.EconomiaAvviso(giocatore, "The villa of " + signore.nome + " has a new slave: " + scheda.nome + ".");
			continue;
		}
		const tipo = this.EconomiaTipoSuddito(ent);
		if (tipo !== "guardia")
			continue;
		scheda.signore = dati.nobile;
		scheda.legame = "guardia";
		Engine.QueryInterface(ent, IID_UnitAI).Guard(dati.nobile, false);
		this.EconomiaAvviso(giocatore, scheda.nome + " swears loyalty to " + signore.nome + ".");
	}
};

/** Una volta al secondo: mette le torri e le mura attorno alle ville finite, le toglie se la villa non c'e' piu'. */
Barter.prototype.EconomiaVilleSecondo = function()
{
	if (!this.economiaVilleDecoro)
		this.economiaVilleDecoro = new Map();
	for (const [villa, pezzi] of this.economiaVilleDecoro)
	{
		if (Engine.QueryInterface(villa, IID_Identity))
			continue;
		for (const ent of pezzi)
			Engine.DestroyEntity(ent);
		this.economiaVilleDecoro.delete(villa);
	}
	if (!this.economiaFeudi)
		return;
	for (const villa of this.economiaFeudi.keys())
	{
		if (this.economiaVilleDecoro.has(villa) || this.EconomiaTipoPossedimento(villa) !== "villa" ||
			Engine.QueryInterface(villa, IID_Foundation))
			continue;
		const cmpPosition = Engine.QueryInterface(villa, IID_Position);
		const cmpOwnership = Engine.QueryInterface(villa, IID_Ownership);
		if (!cmpPosition || !cmpPosition.IsInWorld() || !cmpOwnership)
			continue;
		const centro = cmpPosition.GetPosition2D();
		const angolo = cmpPosition.GetRotation().y;
		const c = Math.cos(angolo);
		const s = Math.sin(angolo);
		const pezzi = [];
		for (const [modello, x, z, giro] of ECONOMIA_VILLA_PEZZI)
		{
			const ent = Engine.AddEntity("special/economia_villa_" + modello);
			Engine.QueryInterface(ent, IID_Ownership).SetOwner(cmpOwnership.GetOwner());
			const cmpNew = Engine.QueryInterface(ent, IID_Position);
			cmpNew.JumpTo(centro.x + x * c + z * s, centro.y - x * s + z * c);
			cmpNew.SetYRotation(angolo + giro * Math.PI / 2);
			pezzi.push(ent);
		}
		this.economiaVilleDecoro.set(villa, pezzi);
	}
};
