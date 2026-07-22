// Per-module permission gate for Manager accounts (§3.5: some modules, e.g. Website CMS,
// are "Permission Based" and only usable by a Manager if the Admin has granted that module
// via Manager.permissions). Core operational modules (billing, tables, etc.) are NOT gated
// here - every active Manager can use them; only call requirePermission for gated modules.

const MODULES = {
  WEBSITE_CMS: "website_cms",
};

const hasPermission = (manager, moduleKey) => {
  return Boolean(manager) && Array.isArray(manager.permissions) && manager.permissions.includes(moduleKey);
};

const requirePermission = (manager, moduleKey) => {
  if (hasPermission(manager, moduleKey)) return { error: false };
  return { error: true, status: 403, message: `Permission denied for module: ${moduleKey}` };
};

module.exports = { MODULES, hasPermission, requirePermission };
