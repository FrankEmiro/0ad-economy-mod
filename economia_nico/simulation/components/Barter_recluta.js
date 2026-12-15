// Mod economia: il municipio recluta uomini pagati in denari. Arrivano subito, non costano
// cibo, legna o metallo e poi prendono la paga normale (i mercenari del mercato restano a parte).

// Per ogni tipo si prende il primo modello che la civilta' del municipio possiede.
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
		"modelli": ["cavalry_spearman_b", "cavalry_swordsman_b", "cavalry_javelineer_b", "cavalry_archer_b", "cavalry_axeman_b"] },
	{ "id": "campione", "nome": "Champion", "cosa": "Elite soldier", "prezzo": 200,
		"modelli": ["champion_infantry", "champion_infantry_swordsman", "champion_infantry_spearman", "champion_infantry_spear",
			"champion_infantry_pikeman", "champion_infantry_maceman", "champion_infantry_axeman", "champion_infantry_amun",
			"champion_infantry_spearman_academy", "champion_cavalry"] }
];

Barter.prototype.EconomiaModelloRecluta = function(civ, recluta)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	return recluta.modelli.map(nome => "units/" + civ + "/" + nome)
		.find(modello => cmpTemplateManager.TemplateExists(modello)) || null;
};

/**
 * I campioni si comprano solo quando il gioco normale li lascia addestrare: serve un proprio edificio
 * che li produce, con epoca ed eventuale ricerca gia' fatte. Solo lettura.
 * @return {{ modello: string } | { bloccato: string }}
 */
Barter.prototype.EconomiaCampione = function(giocatore, civ, recluta)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const inElenco = new Set();
	for (const ent of cmpRangeManager.GetEntitiesByPlayer(giocatore))
	{
		const cmpTrainer = Engine.QueryInterface(ent, IID_Trainer);
		if (!cmpTrainer || Engine.QueryInterface(ent, IID_Foundation))
			continue;
		for (const modello of cmpTrainer.GetEntitiesList())
			if (/\/champion_(infantry|cavalry|ranged|marine|maiden)/.test(modello))
				inElenco.add(modello);
	}
	const pronti = [...inElenco].filter(modello => RequirementsHelper.AreRequirementsMet(
		cmpTemplateManager.GetTemplate(modello)?.Identity?.Requirements, giocatore)).sort();
	// Prima i tipi preferiti (fanteria, poi cavalleria), poi qualunque altro campione disponibile.
	const modello = recluta.modelli.map(nome => "units/" + civ + "/" + nome).find(m => pronti.includes(m)) || pronti[0];
	if (modello)
		return { "modello": modello };
	const cmpTechnologyManager = QueryPlayerIDInterface(giocatore, IID_TechnologyManager);
	if (!cmpTechnologyManager.IsTechnologyResearched("phase_city"))
		return { "bloccato": "Not yet: advance to the next phase first" };
	return { "bloccato": inElenco.size ? "First you need the technology that unlocks champions" :
		"You need a building that trains champions" };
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
				"bloccato": r.id === "campione" ? this.EconomiaCampione(giocatore, civ, r).bloccato || "" : "" })),
		"nobili": nobili
	};
};

/** Ordine del giocatore: reclutare "quanti" uomini; "nobile" (facoltativo) e' il signore da scortare. */
Barter.prototype.EconomiaRecluta = function(giocatore, edificio, tipo, quanti, nobile)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	const recluta = ECONOMIA_RECLUTE.find(r => r.id === tipo);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !recluta || !this.EconomiaPuoReclutare(giocatore, edificio) ||
		quanti !== 1 && quanti !== 5)
		return;
	const civ = Engine.QueryInterface(edificio, IID_Identity).GetCiv();
	let modello = this.EconomiaModelloRecluta(civ, recluta);
	if (recluta.id === "campione")
	{
		const campione = this.EconomiaCampione(giocatore, civ, recluta);
		if (campione.bloccato)
		{
			this.EconomiaAvviso(giocatore, campione.bloccato + ".");
			return;
		}
		modello = campione.modello;
	}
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
