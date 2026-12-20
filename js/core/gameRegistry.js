// Open Module Registry — Each game is an independent module
const registry = new Map();

export function registerGameModule(moduleDef) {
  registry.set(moduleDef.type, moduleDef);
}

export function getGameModule(type) {
  return registry.get(type) || null;
}

export function listGameModules() {
  return Array.from(registry.values());
}
