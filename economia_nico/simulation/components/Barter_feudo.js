// Mod economia: il feudo. Un centro cittadino fondato da un nobile, quando ne hai gia' uno,
// resta legato a lui: se si ribella lo porta con se'. Il primo centro resta sempre tuo.

Barter.prototype.EconomiaFeudiDi = function(nobile)
{
	let quanti = 0;
	if (this.economiaFeudi)
		for (const signore of this.economiaFeudi.values())
			if (signore === nobile)
				++quanti;
	return quanti;
};

Barter.prototype.EconomiaAssegnaFeudo = function(centro, nobile)
{
	if (!this.economiaFeudi)
		this.economiaFeudi = new Map();
	this.economiaFeudi.set(centro, nobile);
};

/** Il cantiere diventa edificio, o il nobile cambia modello: il legame resta. */
Barter.prototype.EconomiaRinominaFeudo = function(vecchia, nuova)
{
	const bandiera = this.economiaCentriRibelli && this.economiaCentriRibelli.get(vecchia);
	if (bandiera !== undefined)
	{
		this.economiaCentriRibelli.delete(vecchia);
		this.economiaCentriRibelli.set(nuova, bandiera);
	}
	if (!this.economiaFeudi)
		return;
	const signore = this.economiaFeudi.get(vecchia);
	if (signore !== undefined)
	{
		this.economiaFeudi.delete(vecchia);
		this.economiaFeudi.set(nuova, signore);
	}
	for (const [centro, nobile] of this.economiaFeudi)
		if (nobile === vecchia)
			this.economiaFeudi.set(centro, nuova);
};

/** Cade il legame se il centro non c'e' piu' o cambia mano, o se il signore non e' piu' un tuo nobile. */
Barter.prototype.EconomiaControllaFeudi = function()
{
	if (!this.economiaFeudi)
		return;
	for (const [centro, nobile] of this.economiaFeudi)
	{
		const cmpOwnership = Engine.QueryInterface(centro, IID_Ownership);
		if (!cmpOwnership || cmpOwnership.GetOwner() <= 0 || !this.EconomiaSignore(cmpOwnership.GetOwner(), nobile))
		{
			this.economiaFeudi.delete(centro);
			// Il centro e' ancora del giocatore ma il suo nobile non c'e' piu': resta "orfano", un altro nobile lo puo' adottare.
			if (cmpOwnership && cmpOwnership.GetOwner() > 0 && Engine.QueryInterface(centro, IID_Identity)?.HasClass("CivCentre"))
			{
				if (!this.economiaOrfani)
					this.economiaOrfani = new Map();
				this.economiaOrfani.set(centro, cmpOwnership.GetOwner());
			}
		}
	}
};

/** I centri orfani di un giocatore (ancora suoi, senza nobile). Solo lettura. */
Barter.prototype.EconomiaCentriOrfani = function(giocatore)
{
	const lista = [];
	if (this.economiaOrfani)
		for (const [centro, proprietario] of this.economiaOrfani)
		{
			const cmpOwnership = Engine.QueryInterface(centro, IID_Ownership);
			// Qui non si cancella nulla: questa funzione la chiama anche l'interfaccia, solo sul computer
			// di chi guarda. Modificare i dati da li' manda la partita in rete fuori sincrono.
			if (cmpOwnership && cmpOwnership.GetOwner() === giocatore && proprietario === giocatore &&
				!(this.economiaFeudi && this.economiaFeudi.has(centro)) &&
				!Engine.QueryInterface(centro, IID_Foundation))
				lista.push(centro);
		}
	return lista;
};

/** Ogni nobile scelto adotta il centro orfano piu' vicino: ne diventa il signore (feudo). */
Barter.prototype.EconomiaAdottaCentro = function(giocatore, unita)
{
	for (const ent of unita)
	{
		const scheda = this.EconomiaSignore(giocatore, ent);
		if (!scheda)
			continue;
		const orfani = this.EconomiaCentriOrfani(giocatore);
		if (!orfani.length)
			return this.EconomiaAvviso(giocatore, "There are no centres without a noble.");
		const pos = Engine.QueryInterface(ent, IID_Position);
		if (!pos || !pos.IsInWorld())
			continue;
		const a = pos.GetPosition2D();
		let migliore = null, distanza = Infinity;
		for (const centro of orfani)
		{
			const cp = Engine.QueryInterface(centro, IID_Position);
			if (!cp || !cp.IsInWorld())
				continue;
			const d = a.distanceToSquared(cp.GetPosition2D());
			if (d < distanza)
			{
				distanza = d;
				migliore = centro;
			}
		}
		if (migliore === null)
			continue;
		this.economiaOrfani.delete(migliore);
		this.EconomiaAssegnaFeudo(migliore, ent);
		this.EconomiaAvviso(giocatore, scheda.nome + " is the new lord of the centre left without a noble.");
	}
};

/** Il nobile si ribella: i suoi centri passano con lui. Restituisce quanti. */
Barter.prototype.EconomiaFeudiRibelli = function(nobile)
{
	let quanti = 0;
	if (this.economiaFeudi)
		for (const [centro, signore] of this.economiaFeudi)
		{
			if (signore !== nobile)
				continue;
			this.economiaFeudi.delete(centro);
			const cmpOwnership = Engine.QueryInterface(centro, IID_Ownership);
			if (cmpOwnership)
			{
				cmpOwnership.SetOwner(0);
				++quanti;
			}
		}
	return quanti;
};
