// Mod economia: cassa iniziale in denari per ogni giocatore (non per Gaia, cioe' la natura).
// OnGlobalInitGame viene chiamata una volta all'inizio di una partita nuova.
const ECONOMIA_CASSA_INIZIALE = 1000;

const economia_OnGlobalInitGame = Player.prototype.OnGlobalInitGame;
Player.prototype.OnGlobalInitGame = function(msg)
{
	economia_OnGlobalInitGame.call(this, msg);

	if (this.playerID > 0)
	{
		this.SetResourceCounts({ "denari": ECONOMIA_CASSA_INIZIALE });
		// Avvia paghe e consumi (il gestore parte una volta sola).
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAvvia();
	}
};
