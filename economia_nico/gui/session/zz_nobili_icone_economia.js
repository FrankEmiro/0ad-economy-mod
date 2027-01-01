// Mod economia: nobili, Re e cariche hanno un ritratto loro. Nella selezione di piu' unita' ognuno ha un riquadro suo,
// in testa agli altri, cosi' non si confonde con gli uomini dello stesso tipo. Solo aspetto: la simulazione non cambia.

const ECONOMIA_RITRATTI = {
	"re": ["0re", "The King"], "generale": ["1generale", "General"], "tesoriere": ["2tesoriere", "Treasurer"],
	"giudice": ["3giudice", "Judge"], "nobile": ["4nobile", "Noble"]
};

/** Quale ritratto spetta a questa unita'; null se non e' un nobile. */
function economiaRango(stato)
{
	const dati = stato && stato.economia;
	if (!dati || !dati.nobile && !dati.re)
		return null;
	return dati.re ? "re" : ECONOMIA_RITRATTI[dati.carica] ? dati.carica : "nobile";
}

function economiaRitratto(rango)
{
	return "stretched:session/portraits/economia/rango_" + rango + ".png";
}

/** La chiave del gruppo: normale per tutti, una per ciascun nobile (il "!" la mette prima delle altre). */
function economiaChiaveGruppo(stato, normale)
{
	const rango = economiaRango(stato);
	return rango ? "!" + ECONOMIA_RITRATTI[rango][0] + "&" + stato.id : normale;
}

var economia_icone_add = EntityGroups.prototype.add;
EntityGroups.prototype.add = function(ents)
{
	economia_icone_add.call(this, ents);
	for (const ent of ents)
	{
		const vecchia = this.ents[ent];
		if (!vecchia)
			continue;
		const nuova = economiaChiaveGruppo(GetEntityState(ent), vecchia);
		if (nuova === vecchia)
			continue;
		this.removeEnt(ent);
		this.groups[nuova] = (this.groups[nuova] || 0) + 1;
		this.ents[ent] = nuova;
	}
};

/** Chi diventa nobile (o cambia carica) mentre e' selezionato passa subito al suo riquadro. */
function economiaGruppiDaRifare(gruppi)
{
	for (const ent in gruppi.ents)
	{
		const chiave = gruppi.ents[ent], stato = GetEntityState(+ent);
		if (stato && (chiave[0] == "!" ? chiave : null) !== economiaChiaveGruppo(stato, null))
			return true;
	}
	return false;
}

var economia_icone_getItems = g_SelectionPanels.Selection.getItems;
g_SelectionPanels.Selection.getItems = function(unitEntStates)
{
	if (unitEntStates.length > 1 && economiaGruppiDaRifare(g_Selection.groups))
		g_Selection.groups.rebuildGroup({});
	return economia_icone_getItems.call(this, unitEntStates);
};

var economia_icone_setupButton = g_SelectionPanels.Selection.setupButton;
g_SelectionPanels.Selection.setupButton = function(data)
{
	const fatto = economia_icone_setupButton.call(this, data);
	const stato = fatto && GetEntityState(data.item.ents[0]);
	const rango = stato && economiaRango(stato);
	if (rango)
	{
		data.icon.sprite = economiaRitratto(rango);
		data.button.tooltip = ECONOMIA_RITRATTI[rango][1] + (stato.economia.nome ? ": " + stato.economia.nome : "") + "\n" + data.button.tooltip;
	}
	return fatto;
};

var economia_icone_displaySingle = displaySingle;
displaySingle = function(entState)
{
	economia_icone_displaySingle(entState);
	const rango = economiaRango(entState);
	if (rango)
		Engine.GetGUIObjectByName("icon").sprite = economiaRitratto(rango);
};
