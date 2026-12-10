// Every screen with nothing in the database at all: the empty states must draw without errors too.
const eos = require("../eos.js"), smoke = require("./smoke.js"), D = require("../data/base.js");
module.exports = { about: "Every screen with an empty database: the empty states draw, with no errors.", timeout: 300,
  start: () => ({ fixtures: { ...D.SHAPES, "rpc:gis_catalog": [] }, now: D.NOW, grants: [...eos.ALL_GRANTS, "settings.manage", "records.delete"] }),
  run: t => smoke.tour(t, []) };
