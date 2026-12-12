// Mod economia: un clic sulla moneta in alto apre il registro della cassa.
const economia_initCounters = CounterManager.prototype.init;
CounterManager.prototype.init = function()
{
	economia_initCounters.call(this);
	for (const counter of this.counters)
		if (counter.resCode === "denari")
			counter.panel.onPress = () => economiaMostraRegistro();
};
