// Mod economia: la scorta del nobile in formazione.
// Con la formazione accesa ogni guardia ha un posto fisso attorno al nobile (fanti davanti e ai lati,
// tiratori dietro, cavalieri sulle ali). Se arriva un nemico escono dai ranghi, poi tornano al posto.
// Il movimento sta in UnitAI_economia.js.

const ECONOMIA_SCHIERA_PASSO = 2.5;   // metri tra due fanti affiancati
const ECONOMIA_SCHIERA_FILA = 3;      // metri tra due file

/** Le unita' che stanno facendo la guardia a questo nobile. Solo lettura. */
Barter.prototype.EconomiaScortaDi = function(nobile)
{
	const cmpGuard = Engine.QueryInterface(nobile, IID_Guard);
	const padrone = Engine.QueryInterface(nobile, IID_Ownership)?.GetOwner();
	return cmpGuard ? cmpGuard.GetEntities().filter(ent =>
		Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === padrone &&
		Engine.QueryInterface(ent, IID_UnitAI)?.IsGuardOf() === nobile) : [];
};

/** Ordine del giocatore: formazione accesa o spenta per i nobili scelti. */
Barter.prototype.EconomiaOrdineSchiera = function(giocatore, unita, accesa)
{
	for (const nobile of unita)
	{
		const scheda = this.EconomiaSignore(giocatore, nobile) && this.EconomiaMiaPersona(giocatore, nobile);
		if (!scheda)
			continue;
		scheda.schiera = accesa;
		if (accesa)
			for (const [ent, suddito] of this.EconomiaSudditiDi(nobile))
				if (suddito.legame === "guardia" && !suddito.ribelle)
					Engine.QueryInterface(ent, IID_UnitAI)?.Guard(nobile, false);
		this.EconomiaAvviso(giocatore, scheda.nome + (accesa ?
			": the escort forms up (" + this.EconomiaScortaDi(nobile).length + " men)." : ": the escort is free again."));
	}
	this.EconomiaSchieraSecondo(giocatore);
};

/** I posti attorno al nobile: x di lato (destra positiva), z avanti. */
Barter.prototype.EconomiaPostiSchiera = function(guardie)
{
	const mischia = [];
	const tiratori = [];
	const cavalieri = [];
	for (const ent of guardie.slice().sort((a, b) => a - b))
	{
		const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
		if (cmpIdentity?.HasClass("Cavalry") || cmpIdentity?.HasClass("Elephant"))
			cavalieri.push(ent);
		else if (cmpIdentity?.HasClass("Ranged"))
			tiratori.push(ent);
		else
			mischia.push(ent);
	}
	const passo = ECONOMIA_SCHIERA_PASSO;
	const fila = ECONOMIA_SCHIERA_FILA;
	const posti = new Map();
	// Fanti: ad ogni giro cinque davanti e due per fianco.
	mischia.forEach((ent, i) =>
	{
		const giro = Math.floor(i / 9);
		const davanti = 4 + giro * fila;
		const lato = 2 * passo + giro * fila;
		const [x, z] = [[0, davanti], [-passo, davanti], [passo, davanti], [-2 * passo, davanti], [2 * passo, davanti],
			[-lato, 1], [lato, 1], [-lato, -2], [lato, -2]][i % 9];
		posti.set(ent, { "x": x, "z": z });
	});
	// Tiratori: file da cinque alle spalle.
	tiratori.forEach((ent, i) =>
		posti.set(ent, { "x": [0, -passo, passo, -2 * passo, 2 * passo][i % 5], "z": -4 - Math.floor(i / 5) * fila }));
	// Cavalieri: sulle ali, all'esterno dei fanti.
	const ala = 2 * passo + Math.max(0, Math.ceil(mischia.length / 9) - 1) * fila + 4.5;
	cavalieri.forEach((ent, i) =>
		posti.set(ent, { "x": (i % 2 ? 1 : -1) * (ala + Math.floor(i / 6) * 4), "z": 3 - Math.floor(i % 6 / 2) * 4.5 }));
	return posti;
};

/** Una volta al secondo: assegna i posti e li toglie a chi non fa piu' parte di una scorta in formazione. */
Barter.prototype.EconomiaSchieraSecondo = function(giocatore)
{
	if (!this.economiaUnita)
		return;
	if (!this.economiaSchierati)
		this.economiaSchierati = {};
	const nuovi = new Set();
	for (const [nobile, scheda] of this.economiaUnita)
	{
		if (!scheda.schiera || !this.EconomiaSignore(giocatore, nobile))
			continue;
		for (const [ent, posto] of this.EconomiaPostiSchiera(this.EconomiaScortaDi(nobile)))
		{
			Engine.QueryInterface(ent, IID_UnitAI).economiaPosto = { "x": posto.x, "z": posto.z, "di": nobile };
			nuovi.add(ent);
		}
	}
	for (const ent of this.economiaSchierati[giocatore] || [])
	{
		const cmpUnitAI = !nuovi.has(ent) && Engine.QueryInterface(ent, IID_UnitAI);
		if (cmpUnitAI)
			delete cmpUnitAI.economiaPosto;
	}
	this.economiaSchierati[giocatore] = nuovi;
};
