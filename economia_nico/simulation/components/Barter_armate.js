// Mod economia: le armate di una citta' e il lato militare del pilota automatico.
// - "Armate": dal centro civico si mandano tutti i soldati della citta' in un punto della mappa (marciano e attaccano chi trovano)
//   oppure si richiamano al centro. Nobili, lavoratori e mercanti restano a casa.
// - Il pilota con la priorita' militare alta costruisce caserme e addestra i soldati migliori che puo' permettersi,
//   lasciando sempre una riserva di risorse; con la priorita' alta migliora anche le armi nella fucina.
// Tutto avviene nella simulazione (uguale su tutti i computer, niente Math.random).

Barter.prototype.economiaArmateDati = {
	"riserva": 100,          // risorsa che il pilota non spende mai per i soldati
	"riservaFucina": 300,    // risorsa che resta dopo una miglioria della fucina
	"massimoSoldati": 120,   // soldati mossi con un solo ordine
	"edificiMilitari": ["Barracks", "Stable", "Gymnasium"],
	// Quota voluta di soldati: mischia, tiro, cavalleria.
	"quote": { "mischia": 0.5, "tiro": 0.33, "cavalleria": 0.17 }
};

/** I soldati (fanti, cavalieri e campioni, non nobili) che si trovano nella citta' di un centro. Solo lettura. */
Barter.prototype.EconomiaSoldatiCitta = function(giocatore, centro)
{
	const risultato = [];
	if (!this.economiaUnita)
		return risultato;
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	for (const ent of cmpRange.GetEntitiesByPlayer(giocatore))
	{
		const sch = this.economiaUnita.get(ent);
		if (!sch || sch.nobile || !Engine.QueryInterface(ent, IID_UnitAI))
			continue;
		const categoria = this.EconomiaCategoria(ent);
		if (categoria !== "fante" && categoria !== "cavaliere" && categoria !== "campione")
			continue;
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		if (!cmpPos || !cmpPos.IsInWorld() || Engine.QueryInterface(ent, IID_Health)?.GetHitpoints() === 0)
			continue;
		if (this.EconomiaCittaPunto(cmpPos.GetPosition2D(), giocatore) === centro)
			risultato.push(ent);
	}
	return risultato;
};

/**
 * Ordine del giocatore dai centri civici scelti: "marcia" (soldati al punto x,z, attaccano quello che incontrano)
 * o "richiama" (tornano al centro). I soldati che gia' sono fuori citta' per un ordine precedente restano nella lista
 * dell'armata di quel centro, cosi' si possono richiamare.
 */
Barter.prototype.EconomiaOrdineArmate = function(giocatore, scelti, azione, x, z)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || (azione !== "marcia" && azione !== "richiama"))
		return;
	if (azione === "marcia" && !(isFinite(x) && isFinite(z)))
		return;
	if (!this.economiaArmate)
		this.economiaArmate = new Map();
	const miei = this.EconomiaCentri(giocatore);
	let mossi = 0;
	for (const centro of scelti.slice(0, 20))
	{
		if (miei.indexOf(centro) === -1)
			continue;
		let soldati = this.EconomiaSoldatiCitta(giocatore, centro);
		const fuori = this.economiaArmate.get(centro);
		if (azione === "richiama" && fuori)
			for (const ent of fuori)
				if (soldati.indexOf(ent) === -1 && Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore &&
					Engine.QueryInterface(ent, IID_Health)?.GetHitpoints() > 0 && Engine.QueryInterface(ent, IID_UnitAI))
					soldati.push(ent);
		soldati = soldati.slice(0, this.economiaArmateDati.massimoSoldati);
		if (!soldati.length)
			continue;
		const cmd = azione === "marcia" ?
			{ "type": "attack-walk", "entities": soldati, "x": x, "z": z, "targetClasses": { "attack": ["Unit", "Structure"] },
				"allowCapture": false, "queued": false, "pushFront": false } :
			{ "type": "walk", "entities": soldati, "x": Engine.QueryInterface(centro, IID_Position).GetPosition2D().x + 12,
				"z": Engine.QueryInterface(centro, IID_Position).GetPosition2D().y + 12, "queued": false, "pushFront": false };
		g_Commands[azione === "marcia" ? "attack-walk" : "walk"](giocatore, cmd, { "entities": soldati, "cmpPlayer": cmpPlayer, "controlAllUnits": false });
		if (azione === "marcia")
			this.economiaArmate.set(centro, soldati.slice());
		else
			this.economiaArmate.delete(centro);
		mossi += soldati.length;
	}
	this.EconomiaAvviso(giocatore, mossi ?
		(azione === "marcia" ? mossi + " soldiers march to the chosen point and attack whoever they find." : mossi + " soldiers return to the civic centre.") :
		"No soldiers to move (nobles, workers and traders stay at home).");
};

/** Le caratteristiche utili di un modello di unita': categoria, costo totale, se e' un campione. null se non e' un soldato semplice. */
Barter.prototype.EconomiaMilitareModello = function(nome)
{
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	if (!cmpTemplateManager.TemplateExists(nome) || /hero|mercenary|siege|ship|support|champion_(elephant|chariot)/.test(nome))
		return null;
	const t = cmpTemplateManager.GetTemplate(nome);
	if (!t || !t.Attack)
		return null;
	// Le classi stanno in "Classes" e in "VisibleClasses" (per esempio Soldier, Champion, Ranged, Cavalry).
	const classi = ((t.Identity && t.Identity.Classes && t.Identity.Classes._string || "") + " " +
		(t.Identity && t.Identity.VisibleClasses && t.Identity.VisibleClasses._string || "")).split(/\s+/);
	if (classi.indexOf("Support") !== -1 || classi.indexOf("Hero") !== -1 || classi.indexOf("Siege") !== -1 || classi.indexOf("Ship") !== -1 || classi.indexOf("Elephant") !== -1)
		return null;
	const costo = {};
	let totale = 0;
	for (const r of ["food", "wood", "stone", "metal"])
	{
		costo[r] = +(t.Cost && t.Cost.Resources && t.Cost.Resources[r] || 0);
		totale += costo[r];
	}
	return {
		"nome": nome, "costo": costo, "totale": totale,
		"campione": classi.indexOf("Champion") !== -1,
		"genere": classi.indexOf("Cavalry") !== -1 ? "cavalleria" : classi.indexOf("Ranged") !== -1 ? "tiro" : "mischia"
	};
};

/**
 * Il pilota fa addestrare soldati in un edificio militare libero: sceglie il genere che manca di piu' (meta' mischia, un terzo tiro,
 * il resto cavalleria) e, fra le unita' di quel genere, la piu' forte che si puo' permettere lasciando la riserva. I campioni solo
 * quando il gioco normale li rende addestrabili (CanTrain). Restituisce quanti soldati ha messo in coda.
 */
Barter.prototype.EconomiaPilotaAddestraMilitare = function(cmpPlayer, edificio, conteggio, manca)
{
	const d = this.economiaArmateDati;
	const cmpTrainer = Engine.QueryInterface(edificio, IID_Trainer);
	const cmpCoda = Engine.QueryInterface(edificio, IID_ProductionQueue);
	if (!cmpTrainer || !cmpCoda || cmpCoda.HasQueuedProduction() || manca <= 0)
		return 0;
	const candidati = cmpTrainer.GetEntitiesList().filter(n => cmpTrainer.CanTrain(n)).map(n => this.EconomiaMilitareModello(n)).filter(m => m);
	if (!candidati.length)
		return 0;
	const totale = conteggio.mischia + conteggio.tiro + conteggio.cavalleria;
	const generi = Object.keys(d.quote).filter(g => candidati.some(m => m.genere === g));
	// Il genere con piu' distacco fra la quota voluta e quanti ce ne sono (a parita': l'ordine mischia, tiro, cavalleria).
	generi.sort((a, b) => (d.quote[b] * (totale + 1) - conteggio[b]) - (d.quote[a] * (totale + 1) - conteggio[a]) ||
		Object.keys(d.quote).indexOf(a) - Object.keys(d.quote).indexOf(b));
	const scorte = cmpPlayer.GetResourceCounts();
	const posti = cmpPlayer.GetPopulationLimit() - cmpPlayer.GetPopulationCount();
	for (const genere of generi)
	{
		// Prima i campioni, poi i piu' costosi (costano di piu' perche' valgono di piu').
		const lista = candidati.filter(m => m.genere === genere).sort((a, b) => (b.campione - a.campione) || (b.totale - a.totale) || (a.nome < b.nome ? -1 : 1));
		for (const m of lista)
		{
			let quanti = Math.min(m.campione ? 1 : 5, manca, posti);
			while (quanti > 0 && !Object.keys(m.costo).every(r => scorte[r] - m.costo[r] * quanti >= (m.costo[r] > 0 ? d.riserva : 0)))
				--quanti;
			if (quanti > 0 && cmpCoda.AddItem(m.nome, "unit", quanti))
			{
				conteggio[genere] += quanti;
				return quanti;
			}
		}
	}
	return 0;
};

/** Con la priorita' militare alta la fucina migliora le armi, solo se dopo la spesa resta una riserva. */
Barter.prototype.EconomiaPilotaMigliora = function(cmpPlayer, fucina)
{
	const d = this.economiaArmateDati;
	const cmpTrainerLike = Engine.QueryInterface(fucina, IID_Researcher);
	const cmpCoda = Engine.QueryInterface(fucina, IID_ProductionQueue);
	if (!cmpTrainerLike || !cmpCoda || cmpCoda.HasQueuedProduction())
		return false;
	const scorte = cmpPlayer.GetResourceCounts();
	for (const tech of cmpTrainerLike.GetTechnologiesList())
	{
		if (typeof tech !== "string")
			continue;
		const costo = TechnologyTemplates.Get(tech)?.cost;
		if (!costo)
			continue;
		if (["food", "wood", "stone", "metal"].every(r => scorte[r] - (+costo[r] || 0) >= d.riservaFucina) && cmpCoda.AddItem(tech, "technology", 1))
			return true;
	}
	return false;
};
