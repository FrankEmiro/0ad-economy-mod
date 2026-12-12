// Mod economia: visuale ravvicinata su una propria unita'.
// Con il tasto I si passa: dall'alto da vicino -> alle spalle -> con i suoi occhi -> visuale normale.
// Restando sull'unita' ci si guarda attorno: frecce, WASD o Q/E per girare e inclinare,
// tasto centrale del mouse tenuto premuto per trascinare, rotella per la distanza, R per raddrizzare.
// Si cambia solo la telecamera: la partita non viene toccata.

// distanza dall'unita' (metri), inclinazione verso il basso (gradi) e limiti entro cui si puo' cambiare
const ECONOMIA_VISUALI = [
	{ "nome": "alto", "distanza": 35, "inclinazione": 70, "minima": 20, "massima": 88, "vicino": 12, "lontano": 80, "giraConUnita": false, "faccine": 0.6 },
	{ "nome": "spalle", "distanza": 16, "inclinazione": 22, "minima": 2, "massima": 75, "vicino": 8, "lontano": 45, "giraConUnita": true, "faccine": 0.4 },
	{ "nome": "occhi", "distanza": 0, "inclinazione": 7.5, "minima": -15, "massima": 60, "giraConUnita": true, "faccine": 0.4 }
];
const ECONOMIA_GIRO_TASTI = 2.0;       // radianti al secondo, come la telecamera normale
const ECONOMIA_INCLINA_TASTI = 60;     // gradi al secondo
const ECONOMIA_GIRO_MOUSE = 0.008;     // radianti per punto trascinato
const ECONOMIA_ALTEZZA_OCCHI = 4;      // come la visuale in prima persona del gioco

var g_EconomiaVisuale = null;

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.visuale"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.visuale", "I");
	Engine.ReloadHotkeys();
}

function economiaCambiaVisuale()
{
	if (!g_EconomiaVisuale)
	{
		const ent = g_Selection.getFirstSelected();
		const stato = ent && GetEntityState(ent);
		if (!stato || !stato.position || !hasClass(stato, "Unit") || stato.player !== Engine.GetPlayerID())
			return;
		const posizione = Engine.GetCameraPosition();
		const rotazione = Engine.GetCameraRotation();
		g_EconomiaVisuale = {
			"ent": ent,
			"modo": 0,
			"prima": { "posizione": posizione, "rotazione": rotazione, "zoom": Engine.GetCameraZoom() },
			"attuale": null
		};
		economiaRaddrizza();
		economiaScalaFaccine(ECONOMIA_VISUALI[0].faccine);
		Engine.CameraFollow(0);
		Engine.GameView_SetConstrainCameraEnabled(false);
		return;
	}

	++g_EconomiaVisuale.modo;
	if (g_EconomiaVisuale.modo >= ECONOMIA_VISUALI.length)
	{
		economiaChiudiVisuale();
		return;
	}
	g_EconomiaVisuale.attuale = null;
	economiaRaddrizza();
	economiaScalaFaccine(ECONOMIA_VISUALI[g_EconomiaVisuale.modo].faccine);
}

/** La telecamera torna alla posizione di partenza della visuale in corso. */
function economiaRaddrizza()
{
	const visuale = ECONOMIA_VISUALI[g_EconomiaVisuale.modo];
	g_EconomiaVisuale.giro = 0;
	g_EconomiaVisuale.inclinazione = visuale.inclinazione;
	g_EconomiaVisuale.distanza = visuale.distanza;
}

function economiaScalaFaccine(scala)
{
	Engine.GuiInterfaceCall("EconomiaScalaFaccine", { "scala": scala });
}

function economiaGira(giro, inclinazione)
{
	const visuale = ECONOMIA_VISUALI[g_EconomiaVisuale.modo];
	g_EconomiaVisuale.giro += giro;
	g_EconomiaVisuale.inclinazione = Math.max(visuale.minima,
		Math.min(visuale.massima, g_EconomiaVisuale.inclinazione + inclinazione));
}

function economiaTasto(nome)
{
	return Engine.HotkeyIsPressed(nome);
}

function economiaLeggiTasti(secondi)
{
	if (economiaTasto("camera.reset"))
		return economiaRaddrizza();
	const premuto = (...nomi) => nomi.some(economiaTasto) ? 1 : 0;
	// Stessi versi della telecamera normale.
	const giro = premuto("camera.rotate.cw", "camera.right") - premuto("camera.rotate.ccw", "camera.left");
	const inclina = premuto("camera.rotate.down", "camera.down") - premuto("camera.rotate.up", "camera.up");
	economiaGira(giro * ECONOMIA_GIRO_TASTI * secondi, inclina * ECONOMIA_INCLINA_TASTI * secondi);
}

function economiaChiudiVisuale()
{
	const prima = g_EconomiaVisuale.prima;
	g_EconomiaVisuale = null;
	economiaScalaFaccine(1);
	Engine.CameraFollow(0);
	Engine.GameView_SetConstrainCameraEnabled(true);
	Engine.SetCameraData(prima.posizione.x, prima.posizione.y, prima.posizione.z,
		prima.rotazione.x, prima.rotazione.y, prima.zoom);
}

function economiaAggiornaVisuale(millisecondi)
{
	if (!g_EconomiaVisuale)
		return;
	const visuale = ECONOMIA_VISUALI[g_EconomiaVisuale.modo];
	const stato = GetEntityState(g_EconomiaVisuale.ent);
	// L'unita' e' morta o entrata in un edificio.
	if (!stato || !stato.position)
	{
		economiaChiudiVisuale();
		return;
	}
	economiaLeggiTasti(Math.min(millisecondi, 100) / 1000);

	const direzione = visuale.giraConUnita ? stato.economiaAngolo : 0;
	const meta = { "x": stato.position.x, "y": stato.position.y, "z": stato.position.z, "angolo": direzione };
	let a = g_EconomiaVisuale.attuale;
	if (!a)
		a = g_EconomiaVisuale.attuale = meta;
	else
	{
		// Movimento morbido: la posizione dell'unita' arriva a scatti, una volta per turno di gioco.
		const f = 1 - Math.exp(-Math.min(millisecondi, 100) / 180);
		a.x += (meta.x - a.x) * f;
		a.y += (meta.y - a.y) * f;
		a.z += (meta.z - a.z) * f;
		const giro = Math.atan2(Math.sin(meta.angolo - a.angolo), Math.cos(meta.angolo - a.angolo));
		a.angolo += giro * f / 2;
	}

	const inclinazione = g_EconomiaVisuale.inclinazione * Math.PI / 180;
	const guarda = a.angolo + g_EconomiaVisuale.giro;
	if (visuale.nome === "occhi")
	{
		// Un po' avanti rispetto al centro dell'unita', nella direzione in cui si guarda.
		Engine.SetCameraData(
			a.x + Math.sin(guarda) * 0.5, a.y + ECONOMIA_ALTEZZA_OCCHI, a.z + Math.cos(guarda) * 0.5,
			inclinazione, guarda, Engine.GetCameraZoom());
		return;
	}
	const indietro = g_EconomiaVisuale.distanza * Math.cos(inclinazione);
	Engine.SetCameraData(
		a.x - Math.sin(guarda) * indietro,
		a.y + 2 + g_EconomiaVisuale.distanza * Math.sin(inclinazione),
		a.z - Math.cos(guarda) * indietro,
		inclinazione, guarda, Engine.GetCameraZoom());
}

// Mouse: trascinamento col tasto centrale e rotella, solo mentre la visuale ravvicinata e' attiva.
var g_EconomiaMouse = null;
var economia_handleInputBeforeGui = handleInputBeforeGui;
handleInputBeforeGui = function(ev, hoveredObject)
{
	if (g_EconomiaVisuale)
	{
		if (ev.type === "mousemotion")
		{
			if (g_EconomiaMouse && economiaTasto("camera.pan"))
				economiaGira((ev.x - g_EconomiaMouse.x) * ECONOMIA_GIRO_MOUSE, (ev.y - g_EconomiaMouse.y) * 0.3);
			g_EconomiaMouse = { "x": ev.x, "y": ev.y };
		}
		else if (ev.type === "hotkeydown" && !hoveredObject)
		{
			const visuale = ECONOMIA_VISUALI[g_EconomiaVisuale.modo];
			const passo = { "camera.zoom.wheel.in": -1, "camera.zoom.wheel.out": 1 }[ev.hotkey];
			const scatto = { "camera.rotate.wheel.cw": 1, "camera.rotate.wheel.ccw": -1 }[ev.hotkey];
			if (passo && visuale.vicino)
				g_EconomiaVisuale.distanza = Math.max(visuale.vicino, Math.min(visuale.lontano, g_EconomiaVisuale.distanza * (1 + 0.1 * passo)));
			if (scatto)
				economiaGira(scatto * Math.PI / 12, 0);
			if (passo || scatto)
				return true;
		}
	}
	return economia_handleInputBeforeGui(ev, hoveredObject);
};

var g_EconomiaUltimoTick = Date.now();
var economia_onTick = onTick;
onTick = function()
{
	economia_onTick();
	const ora = Date.now();
	economiaAggiornaVisuale(ora - g_EconomiaUltimoTick);
	g_EconomiaUltimoTick = ora;
};
