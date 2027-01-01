// Mod economia: il municipio recluta uomini pagati in denari. Arrivano subito, non costano
// cibo, legna o metallo e poi prendono la paga normale (i mercenari del mercato restano a parte).

// Per ogni tipo si prende il primo modello che la civilta' del municipio possiede.
// Campioni: un prezzo per ogni tipo, in proporzione a quanto costa nel gioco normale (un fante scelto da 220 risorse vale 200 denari).
const ECONOMIA_CAMPIONE_PREZZO = { "base": 200, "risorse": 220, "minimo": 120, "massimo": 500 };
// Gli edifici dove le civilta' addestrano i campioni: servono a dire al giocatore che cosa gli manca.
const ECONOMIA_CAMPIONE_EDIFICI = ["barracks", "stable", "elephant_stable", "range", "gymnasium", "syssiton", "temple", "temple_amun",
	"great_hall", "academy", "palace", "fortress", "arsenal", "amphitheater_pompeii"];
const ECONOMIA_CAMPIONE_TIPO = /\/champion_(?!healer|infantry_trumpeter|marine_dock|juggernaut)/;

const ECONOMIA_RECLUTE = [
	{ "id": "lavoratore", "nome": "Worker", "cosa": "Gathers and builds", "prezzo": 40,
		"modelli": ["support_civilian"] },
	{ "id": "lancia", "nome": "Spear infantry", "cosa": "Strong against cavalry", "prezzo": 60,
		"modelli": ["infantry_spearman_b", "infantry_pikeman_b"] },
	{ "id": "spada", "nome": "Sword infantry", "cosa": "Strong in melee", "prezzo": 60,
		"modelli": ["infantry_swordsman_b"] },
	{ "id": "tiro", "nome": "Ranged", "cosa": "Strikes from afar", "prezzo": 60,
		"modelli": ["infantry_archer_b", "infantry_slinger_b", "infantry_javelineer_b", "infantry_crossbowman_b"] },
	{ "id": "cavaliere", "nome": "Cavalry", "cosa": "Fast", "prezzo": 90,
		"modelli": ["cavalry_spearman_b", "cavalry_swordsman_b", "cavalry_javelineer_b", "cavalry_archer_b", "cavalry_axeman_b"] }
];

Barter.prototype.EconomiaModelloRecluta = function(civ, recluta)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	return recluta.modelli.map(nome => "units/" + civ + "/" + nome)
		.find(modello => cmpTemplateManager.TemplateExists(modello)) || null;
};

/** Il prezzo in denari di un campione. Solo lettura. */
Barter.prototype.EconomiaCampionePrezzo = function(modello)
{
	const risorse = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).GetTemplate(modello)?.Cost?.Resources || {};
	const d = ECONOMIA_CAMPIONE_PREZZO;
	const somma = ["food", "wood", "stone", "metal"].reduce((n, r) => n + (+risorse[r] || 0), 0);
	return Math.max(d.minimo, Math.min(d.massimo, Math.round(somma * d.base / d.risorse / 10) * 10));
};

/**
 * Tutti i campioni della civilta', uno per riga. Si comprano solo quando il gioco normale li lascia addestrare: serve un proprio
 * edificio che li produce, con epoca ed eventuale ricerca gia' fatte; gli altri hanno in "bloccato" cio' che manca. Solo lettura.
 */
Barter.prototype.EconomiaCampioni = function(giocatore, civ)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const cmpTechnologyManager = QueryPlayerIDInterface(giocatore, IID_TechnologyManager);
	// Quelli di edifici che il giocatore ha gia' (anche conquistati).
	const miei = new Set();
	for (const ent of cmpRangeManager.GetEntitiesByPlayer(giocatore))
	{
		const cmpTrainer = Engine.QueryInterface(ent, IID_Trainer);
		if (!cmpTrainer || Engine.QueryInterface(ent, IID_Foundation))
			continue;
		for (const modello of cmpTrainer.GetEntitiesList())
			if (ECONOMIA_CAMPIONE_TIPO.test(modello))
				miei.add(modello);
	}
	// Quelli che la civilta' potrebbe avere, con l'edificio che serve.
	const dove = new Map();
	for (const nome of ECONOMIA_CAMPIONE_EDIFICI)
	{
		const edificio = "structures/" + civ + "/" + nome;
		const testo = cmpTemplateManager.TemplateExists(edificio) && cmpTemplateManager.GetTemplate(edificio).Trainer?.Entities?._string;
		for (const grezzo of testo ? testo.split(/\s+/) : [])
		{
			const modello = grezzo.replace(/\{(civ|native)\}/g, civ);
			if (!ECONOMIA_CAMPIONE_TIPO.test(modello) || !cmpTemplateManager.TemplateExists(modello))
				continue;
			if (!dove.has(modello))
				dove.set(modello, edificio);
		}
	}
	return [...new Set([...miei, ...dove.keys()])].sort().map(modello =>
	{
		const pronto = RequirementsHelper.AreRequirementsMet(cmpTemplateManager.GetTemplate(modello)?.Identity?.Requirements, giocatore);
		return {
			"modello": modello, "prezzo": this.EconomiaCampionePrezzo(modello), "edificio": miei.has(modello) ? "" : dove.get(modello) || "",
			"bloccato": miei.has(modello) ? pronto ? "" : cmpTechnologyManager?.IsTechnologyResearched("phase_city") ?
				"The research that unlocks it comes first" : "Not yet: advance to the next phase first" :
				"You need the building that trains it"
		};
	}).sort((a, b) => (a.bloccato ? 1 : 0) - (b.bloccato ? 1 : 0) || a.prezzo - b.prezzo || (a.modello < b.modello ? -1 : 1));
};

/**
 * Con certi potenziamenti i mercenari del gioco vengono promossi appena nascono, cioe' sostituiti
 * da un'altra unita': si crea subito quella promossa, altrimenti borsa e scorta resterebbero
 * all'unita' scomparsa.
 */
Barter.prototype.EconomiaModelloPronto = function(giocatore, modello)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	for (let i = 0; i < 3; ++i)
	{
		const template = cmpTemplateManager.GetTemplate(modello);
		const promozione = template && template.Promotion;
		if (!promozione || !cmpTemplateManager.TemplateExists(promozione.Entity) ||
			ApplyValueModificationsToTemplate("Promotion/RequiredXp", +promozione.RequiredXp, giocatore, template) > 0)
			break;
		modello = promozione.Entity;
	}
	return modello;
};

/** E' un municipio finito di questo giocatore? Solo lettura. */
Barter.prototype.EconomiaPuoReclutare = function(giocatore, ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	return giocatore > 0 && !!cmpIdentity && cmpIdentity.HasClass("CivCentre") &&
		Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore &&
		!Engine.QueryInterface(ent, IID_Foundation) && !!Engine.QueryInterface(ent, IID_Footprint);
};

/** I dati della finestra "Recluta". Solo lettura. */
Barter.prototype.EconomiaStatoRecluta = function(giocatore, ent)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !this.EconomiaPuoReclutare(giocatore, ent))
		return null;
	const civ = Engine.QueryInterface(ent, IID_Identity).GetCiv();
	const nobili = [];
	for (const [nobile, scheda] of this.economiaUnita || [])
		if (scheda.nobile && this.EconomiaSignore(giocatore, nobile))
			nobili.push({ "id": nobile, "nome": scheda.nome,
				"liberi": Math.max(0, this.EconomiaMassimoSudditi(nobile) - this.EconomiaSudditiDi(nobile).length) });
	return {
		"cassa": Math.floor(cmpPlayer.GetResourceCounts().denari),
		"posti": Math.max(0, cmpPlayer.GetPopulationLimit() - cmpPlayer.GetPopulationCount()),
		"tipi": ECONOMIA_RECLUTE.filter(r => this.EconomiaModelloRecluta(civ, r))
			.map(r => ({ "id": r.id, "nome": r.nome, "cosa": r.cosa, "prezzo": r.prezzo,
				"modello": this.EconomiaModelloRecluta(civ, r), "bloccato": "" })),
		"campioni": this.EconomiaCampioni(giocatore, civ),
		"nobili": nobili
	};
};

/** Ordine del giocatore: reclutare "quanti" uomini; "nobile" (facoltativo) e' il signore da scortare. */
Barter.prototype.EconomiaRecluta = function(giocatore, edificio, tipo, quanti, nobile, qualeCampione)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	let recluta = ECONOMIA_RECLUTE.find(r => r.id === tipo);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !recluta && tipo !== "campione" || !this.EconomiaPuoReclutare(giocatore, edificio) ||
		quanti !== 1 && quanti !== 5)
		return;
	const civ = Engine.QueryInterface(edificio, IID_Identity).GetCiv();
	let modello = null;
	if (tipo === "campione")
	{
		// Senza un tipo preciso (ordini vecchi) arriva il primo disponibile.
		const campioni = this.EconomiaCampioni(giocatore, civ);
		const campione = qualeCampione ? campioni.find(c => c.modello === qualeCampione) : campioni[0];
		if (!campione || campione.bloccato)
		{
			this.EconomiaAvviso(giocatore, (campione ? campione.bloccato : "Your civilization does not have this champion") + ".");
			return;
		}
		modello = campione.modello;
		recluta = { "id": "campione", "prezzo": campione.prezzo };
	}
	else
		modello = this.EconomiaModelloRecluta(civ, recluta);
	if (!modello)
		return;
	let arrivati = 0;
	let scorta = 0;
	let manca = "";
	let ultimo = "";
	while (arrivati < quanti)
	{
		if (cmpPlayer.GetResourceCounts().denari < recluta.prezzo)
		{
			manca = "the denarii (" + recluta.prezzo + " each)";
			break;
		}
		if (cmpPlayer.GetPopulationCount() >= cmpPlayer.GetPopulationLimit())
		{
			manca = "room: build more houses";
			break;
		}
		const ent = Engine.AddEntity(this.EconomiaModelloPronto(giocatore, modello));
		const posto = Engine.QueryInterface(edificio, IID_Footprint).PickSpawnPoint(ent);
		if (posto.y < 0)
		{
			Engine.DestroyEntity(ent);
			manca = "free space around the Civic Center";
			break;
		}
		Engine.QueryInterface(ent, IID_Position).JumpTo(posto.x, posto.z);
		Engine.QueryInterface(ent, IID_Ownership).SetOwner(giocatore);

		// Il prezzo comprende i primi soldi in tasca alla recluta: dalla cassa esce esattamente il prezzo.
		const scheda = this.EconomiaScheda(cmpPlayer, ent, this.EconomiaCategoria(ent));
		const resto = Math.max(0, recluta.prezzo - scheda.borsa);
		this.EconomiaSegna(cmpPlayer, "reclute", resto);
		cmpPlayer.AddResource("denari", -resto);
		ultimo = scheda.nome;
		++arrivati;

		if (nobile && this.EconomiaSignore(giocatore, nobile) && this.EconomiaTipoSuddito(ent) === "guardia" &&
			scheda.signore === undefined && this.EconomiaSudditiDi(nobile).length < this.EconomiaMassimoSudditi(nobile))
		{
			scheda.signore = nobile;
			scheda.legame = "guardia";
			Engine.QueryInterface(ent, IID_UnitAI).Guard(nobile, false);
			++scorta;
		}
	}
	if (scorta)
	{
		this.economiaUnita.get(nobile).schiera = true;
		this.EconomiaSchieraSecondo(giocatore);
	}
	if (arrivati)
		this.EconomiaAvviso(giocatore, (arrivati === 1 ? ultimo + " arrives at the Civic Center" : "Arriving: " + arrivati + " recruits at the Civic Center") +
			(scorta ? ", escorting " + this.economiaUnita.get(nobile).nome + " (" + scorta + ")" : "") + ".");
	if (manca)
		this.EconomiaAvviso(giocatore, "Not enough " + manca + ".");
};
