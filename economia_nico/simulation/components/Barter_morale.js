// Mod economia: il morale per categoria (Guerrieri, Lavoratori, Mercanti, Nobili) e l'effetto
// della contentezza sul colpo dei soldati. L'umore resta quello di ogni persona (Barter_umore.js):
// qui lo si somma per il giocatore e gli si da' un peso in battaglia.

const ECONOMIA_MORALE_GRUPPI = ["guerrieri", "lavoratori", "mercanti", "nobili"];
// Colpo dei soldati semplici (fanti, cavalieri, campioni) secondo la contentezza.
// I nobili hanno regole proprie (Barter_forza.js) e non rientrano.
const ECONOMIA_MORALE_COLPO = { "contento": 1.05, "scontento": 0.9, "rivolta": 0.8 };
const ECONOMIA_MORALE_SOLDATI = ["fante", "cavaliere", "campione"];

/** In quale gruppo sta una persona (o null se non ha umore). Solo lettura. */
Barter.prototype.EconomiaGruppoMorale = function(ent)
{
	if (!this.EconomiaHaUmore(ent))
		return null;
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	if (scheda && scheda.nobile)
		return "nobili";
	if (Engine.QueryInterface(ent, IID_Identity)?.HasClass("Trader"))
		return "mercanti";
	const categoria = this.EconomiaCategoria(ent);
	return categoria === "civile" || categoria === "schiavo" ? "lavoratori" : "guerrieri";
};

/** Una volta al secondo: il colpo dei soldati semplici segue la loro contentezza. */
Barter.prototype.EconomiaColpoSecondo = function(giocatore, unita)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	if (!cmpModifiersManager || !this.economiaUnita)
		return;
	for (const ent of unita)
	{
		const scheda = this.economiaUnita.get(ent);
		if (!scheda)
			continue;
		const soldato = !scheda.nobile && !scheda.re && ECONOMIA_MORALE_SOLDATI.indexOf(this.EconomiaCategoria(ent)) !== -1;
		const fattore = soldato ? ECONOMIA_MORALE_COLPO[this.EconomiaUmoreFascia(this.EconomiaUmoreValore(scheda))[1]] : undefined;
		const chiave = fattore ? "" + fattore : "";
		if ((scheda.colpoChiave || "") === chiave && (!chiave || cmpModifiersManager.HasAnyModifier("EconomiaColpo", ent)))
			continue;
		cmpModifiersManager.RemoveAllModifiers("EconomiaColpo", ent);
		if (!chiave)
		{
			delete scheda.colpoChiave;
			continue;
		}
		const modifiche = {};
		for (const tipo of ["Melee", "Ranged"])
			for (const danno of ["Hack", "Pierce", "Crush"])
				modifiche["Attack/" + tipo + "/Damage/" + danno] = [{ "affects": ["Unit"], "multiply": fattore }];
		cmpModifiersManager.AddModifiers("EconomiaColpo", modifiche, ent);
		scheda.colpoChiave = chiave;
	}
};

/**
 * Il morale di ogni gruppo: quanti sono, la media, quanti per fascia, cosa pesa di piu' e cosa aiuta.
 * Solo lettura: la chiama l'interfaccia.
 */
Barter.prototype.EconomiaMorale = function(giocatore)
{
	const gruppi = {};
	for (const nome of ECONOMIA_MORALE_GRUPPI)
		gruppi[nome] = { "gruppo": nome, "n": 0, "somma": 0, "fasce": { "contento": 0, "tranquillo": 0, "scontento": 0, "rivolta": 0 },
			"motivi": new Map(), "soldati": { "contento": 0, "scontento": 0, "rivolta": 0 } };
	if (giocatore <= 0)
		return [];
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		const nome = this.EconomiaGruppoMorale(ent);
		if (!nome || !this.EconomiaStato(ent))
			continue;
		const scheda = this.economiaUnita && this.economiaUnita.get(ent);
		const valore = this.EconomiaUmoreValore(scheda);
		const fascia = this.EconomiaUmoreFascia(valore)[1];
		const g = gruppi[nome];
		++g.n;
		g.somma += valore;
		++g.fasce[fascia];
		if (ECONOMIA_MORALE_COLPO[fascia] && !(scheda && scheda.nobile) && ECONOMIA_MORALE_SOLDATI.indexOf(this.EconomiaCategoria(ent)) !== -1)
			++g.soldati[fascia];
		for (const [testo, punti] of this.EconomiaUmoreMotivi(giocatore, ent, scheda))
			g.motivi.set(testo, (g.motivi.get(testo) || 0) + punti);
	}
	return ECONOMIA_MORALE_GRUPPI.map(nome =>
	{
		const g = gruppi[nome];
		const media = g.n ? g.somma / g.n : 0;
		// Peso medio per persona, dal piu' forte; le voci piccole non si mostrano.
		const voci = [...g.motivi.entries()].map(([testo, somma]) => [testo, Math.round(somma / Math.max(1, g.n))]).filter(v => v[1] !== 0);
		return {
			"gruppo": nome, "n": g.n, "media": Math.round(media), "fascia": g.n ? this.EconomiaUmoreFascia(media)[1] : "tranquillo",
			"fasce": g.fasce, "soldati": g.soldati,
			"pesa": voci.filter(v => v[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 3),
			"aiuta": voci.filter(v => v[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3)
		};
	});
};
