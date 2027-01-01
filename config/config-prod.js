/** @type {import('../play.pokemonshowdown.com/src/client-main').PSConfig} */
var Config = Config || {};

/* version */ Config.version = "0";

Config.bannedHosts = ["cool.jit.su", "pokeball-nixonserver.rhcloud.com"];

Config.whitelist = [
	"wikipedia.org",
];

// `defaultserver` specifies the server to use when the domain name in the
// address bar is `Config.routes.client`.
Config.defaultserver = {
	id: "showdown",
	host: "pokemon-dnd.brianslho.info",
	port: 443,
	httpport: 443,
	protocol: "https",
	https: true,
	registered: true,
};

Config.roomsFirstOpenScript = function () {};

Config.customcolors = {
	zarel: "aeo",
};

/*** Begin automatically generated configuration ***/
Config.version = "0.11.2";
Config.translationCachebuster = "";

Config.routes = {
	root: 'pokemonshowdown.com',
	client: 'pokemon-dnd-client.brianslho.info',
	dex: 'dex.pokemonshowdown.com',
	replays: 'replay.pokemonshowdown.com',
	users: 'pokemonshowdown.com/users',
	teams: 'teams.pokemonshowdown.com',
};
/*** End automatically generated configuration ***/
