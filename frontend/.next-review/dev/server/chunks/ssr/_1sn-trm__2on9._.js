(()=>{"use strict";module.exports=["[project]/.next-internal/server/app/(store)/shop/page/actions.mjs { ACTIONS_MODULE0 => \"[project]/src/server/auth/actions.ts [app-rsc] (ecmascript)\" } [app-rsc] (server actions loader, ecmascript)",((__turbopack_context__) => {


return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {
__turbopack_context__.s([
    "00bd60a406b8c2d07c5c1c6bd47e41f21696f4bad9",
    ()=>__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["signOutAction"]
]);
var __TURBOPACK__imported__module__$5b$project$5d2f2e$next$2d$internal$2f$server$2f$app$2f28$store$292f$shop$2f$page$2f$actions$2e$mjs__$7b$__ACTIONS_MODULE0__$3d3e$__$225b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$2922$__$7d$__$5b$app$2d$rsc$5d$__$28$server__actions__loader$2c$__ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i('[project]/.next-internal/server/app/(store)/shop/page/actions.mjs { ACTIONS_MODULE0 => "[project]/src/server/auth/actions.ts [app-rsc] (ecmascript)" } [app-rsc] (server actions loader, ecmascript) <locals>');
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/actions.ts [app-rsc] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f2e$next$2d$internal$2f$server$2f$app$2f28$store$292f$shop$2f$page$2f$actions$2e$mjs__$7b$__ACTIONS_MODULE0__$3d3e$__$225b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$2922$__$7d$__$5b$app$2d$rsc$5d$__$28$server__actions__loader$2c$__ecmascript$29$__$3c$locals$3e$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f2e$next$2d$internal$2f$server$2f$app$2f28$store$292f$shop$2f$page$2f$actions$2e$mjs__$7b$__ACTIONS_MODULE0__$3d3e$__$225b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$2922$__$7d$__$5b$app$2d$rsc$5d$__$28$server__actions__loader$2c$__ecmascript$29$__$3c$locals$3e$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),"[project]/.next-internal/server/app/(store)/shop/page/actions.mjs { ACTIONS_MODULE0 => \"[project]/src/server/auth/actions.ts [app-rsc] (ecmascript)\" } [app-rsc] (server actions loader, ecmascript) <locals>",((__turbopack_context__) => {


return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {
__turbopack_context__.s([]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/actions.ts [app-rsc] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actions$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),"[project]/src/server/admin/accounts.ts [app-rsc] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "activateUsers",
    ()=>activateUsers,
    "changeOwnPassword",
    ()=>changeOwnPassword,
    "changeUserRole",
    ()=>changeUserRole,
    "createAccount",
    ()=>createAccount,
    "issueTemporaryPassword",
    ()=>issueTemporaryPassword,
    "temporaryPassword",
    ()=>temporaryPassword
]);
/**
 * Accounts made or opened by Gloma Online staff.
 * - Resellers and suppliers may sign up themselves, but can only sign in once Gloma Online approves their shop or
 *   business (see signIn). Approving also activates the account (no email confirmation needed: staff vouched for it).
 * - Staff can create a reseller or supplier account directly: it is approved at once.
 * - Staff can issue a temporary password for a reseller or supplier (to send them, e.g. on WhatsApp). It is shown
 *   once and never stored readable; the person must choose their own password at the next sign-in.
 * Passwords people choose themselves are stored only as hashes, so nobody (staff included) can ever read them.
 */ var __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$crypto__$5b$external$5d$__$28$node$3a$crypto$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/node:crypto [external] (node:crypto, cjs)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/expressions/conditions.js [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$sql$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/drizzle-orm/sql/sql.js [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$index$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/src/server/db/schema/index.ts [app-rsc] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/db/schema/identity.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$catalog$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/db/schema/catalog.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/service.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/actor.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$lib$2f$crypto$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/lib/crypto.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/rbac.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/src/server/auth/validation.ts [app-rsc] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$districts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/store/districts.ts [app-rsc] (ecmascript)");
;
;
;
;
;
;
;
;
function temporaryPassword() {
    const sets = [
        "ABCDEFGHJKLMNPQRSTUVWXYZ",
        "abcdefghijkmnpqrstuvwxyz",
        "23456789",
        "!@#$%*-+?"
    ];
    const all = sets.join("");
    const chars = sets.map((s)=>s[(0, __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$crypto__$5b$external$5d$__$28$node$3a$crypto$2c$__cjs$29$__["randomInt"])(s.length)]);
    while(chars.length < 16)chars.push(all[(0, __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$crypto__$5b$external$5d$__$28$node$3a$crypto$2c$__cjs$29$__["randomBytes"])(1)[0] % all.length]);
    for(let i = chars.length - 1; i > 0; i--){
        const j = (0, __TURBOPACK__imported__module__$5b$externals$5d2f$node$3a$crypto__$5b$external$5d$__$28$node$3a$crypto$2c$__cjs$29$__["randomInt"])(i + 1);
        [chars[i], chars[j]] = [
            chars[j],
            chars[i]
        ];
    }
    const p = chars.join("");
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["passwordSchema"].parse(p);
    return p;
}
async function activateUsers(db, userIds, now) {
    if (!userIds.length) return;
    await db.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"]).set({
        status: "active",
        emailVerifiedAt: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$sql$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sql"]`coalesce(${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].emailVerifiedAt}, ${now})`,
        updatedAt: now
    }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["inArray"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id, userIds), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].status, "pending_verification")));
}
async function changeUserRole(db, actor, input, ctx) {
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["need"])(actor, "roles.manage");
    if (!actor.grants.some((g)=>g.role === "super_admin")) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Only a Super Admin can change user roles.", "forbidden");
    if (!/^[0-9a-f-]{36}$/.test(input.userId)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Account not found.", "not_found");
    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["isRole"])(input.role)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose a valid role.", "invalid", "role");
    if (input.userId === actor.userId) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("You can't change your own role.", "self");
    const [target] = await db.select({
        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id,
        email: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].email,
        phone: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].phone
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id, input.userId));
    if (!target) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Account not found.", "not_found");
    const now = ctx.now ?? new Date();
    const creatingShop = input.role === "seller" && !input.shopId;
    const creatingOrganization = input.role === "supplier_owner" && !input.organizationId;
    let shopName = "", handle = "", district = "";
    let businessName = "", legalName = "", registrationNo = "", address = "";
    if (creatingShop) {
        shopName = input.shopName?.trim() ?? "";
        if (shopName.length < 3 || shopName.length > 60) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Shop names need 3–60 characters.", "invalid", "shopName");
        const parsedHandle = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["handleSchema"].safeParse(input.handle);
        if (!parsedHandle.success) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"](parsedHandle.error.issues[0]?.message ?? "Choose a valid shop link.", "invalid", "handle");
        handle = parsedHandle.data;
        district = input.district?.trim() ?? "";
        if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$districts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["DISTRICTS"].includes(district)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose a district.", "invalid", "district");
        if (!input.acceptTerms) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Confirm that the user has accepted the reseller terms.", "terms", "acceptTerms");
        if (!await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["handleAvailable"])(db, handle)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("That shop link is taken. Try another.", "handle_taken", "handle");
    }
    if (creatingOrganization) {
        businessName = input.businessName?.trim() ?? "";
        legalName = input.legalName?.trim() ?? "";
        registrationNo = input.registrationNo?.trim() ?? "";
        district = input.district?.trim() ?? "";
        address = input.address?.trim() ?? "";
        if (businessName.length < 2 || businessName.length > 120) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Enter a business name (2–120 characters).", "invalid", "businessName");
        if (legalName.length > 160) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Registered name must be 160 characters or fewer.", "invalid", "legalName");
        if (registrationNo.length > 60) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Registration number must be 60 characters or fewer.", "invalid", "registrationNo");
        if (!__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$districts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["DISTRICTS"].includes(district)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose a district.", "invalid", "district");
        if (address.length < 5 || address.length > 300) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Enter a business address (5–300 characters).", "invalid", "address");
        if (!input.acceptTerms) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Confirm that the user has accepted the supplier terms.", "terms", "acceptTerms");
    }
    let shopId = null;
    let organizationId = null;
    let pendingApproval = false;
    let oldRoles = [];
    try {
        await db.transaction(async (tx)=>{
            const oldGrants = await tx.select({
                role: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"].role,
                organizationId: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"].organizationId
            }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"].userId, target.id));
            oldRoles = [
                ...new Set(oldGrants.map((g)=>g.role))
            ];
            if (input.role === "seller") {
                if (input.shopId) {
                    if (!/^[0-9a-f-]{36}$/.test(input.shopId)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose a valid shop.", "invalid", "shopId");
                    const [shop] = await tx.select({
                        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"].id,
                        status: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"].status
                    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"].id, input.shopId), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"].ownerUserId, target.id)));
                    if (!shop) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("That shop does not belong to this user.", "invalid", "shopId");
                    shopId = shop.id;
                    pendingApproval = shop.status === "pending_approval";
                } else {
                    const [shop] = await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"]).values({
                        ownerUserId: target.id,
                        name: shopName,
                        handle,
                        status: "pending_approval"
                    }).returning({
                        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"].id
                    });
                    shopId = shop.id;
                    pendingApproval = true;
                    const [profile] = await tx.select({
                        userId: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sellerProfiles"].userId
                    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sellerProfiles"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sellerProfiles"].userId, target.id));
                    if (profile) {
                        await tx.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sellerProfiles"]).set({
                            district,
                            termsAcceptedAt: now,
                            termsVersion: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["TERMS_VERSION"],
                            updatedAt: now
                        }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sellerProfiles"].userId, target.id));
                    } else {
                        await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sellerProfiles"]).values({
                            userId: target.id,
                            district,
                            termsAcceptedAt: now,
                            termsVersion: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["TERMS_VERSION"]
                        });
                    }
                }
            } else if (input.role === "supplier_owner") {
                if (input.organizationId) {
                    if (!/^[0-9a-f-]{36}$/.test(input.organizationId)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose a valid organisation.", "invalid", "organizationId");
                    const [org] = await tx.select({
                        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id,
                        status: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].status,
                        contactEmail: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].contactEmail
                    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id, input.organizationId));
                    const owned = oldGrants.some((g)=>g.organizationId === input.organizationId);
                    if (!org || !owned && org.contactEmail !== target.email) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("That organisation is not linked to this user.", "invalid", "organizationId");
                    organizationId = org.id;
                    pendingApproval = org.status === "pending_verification" || org.status === "under_review";
                } else {
                    const [org] = await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"]).values({
                        name: businessName,
                        legalName: legalName || null,
                        registrationNo: registrationNo || null,
                        contactEmail: target.email,
                        contactPhone: target.phone,
                        district,
                        address,
                        status: "pending_verification"
                    }).returning({
                        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id
                    });
                    organizationId = org.id;
                    pendingApproval = true;
                    await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$catalog$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["warehouses"]).values({
                        organizationId: org.id,
                        code: "MAIN",
                        name: "Main store",
                        district,
                        address
                    });
                }
            } else if (input.role === "supplier_staff" || input.role === "warehouse_operator") {
                if (!input.organizationId || !/^[0-9a-f-]{36}$/.test(input.organizationId)) {
                    throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose an approved supplier organisation.", "invalid", "organizationId");
                }
                const [org] = await tx.select({
                    id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id
                }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id, input.organizationId), (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].status, "approved")));
                if (!org) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose an approved supplier organisation.", "invalid", "organizationId");
                organizationId = org.id;
            }
            await tx.delete(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"].userId, target.id));
            await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"]).values({
                userId: target.id,
                role: input.role,
                organizationId,
                shopId,
                grantedBy: actor.userId
            });
            await tx.delete(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sessions"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sessions"].userId, target.id));
        });
    } catch (e) {
        const message = String(e.cause?.message ?? e.message);
        if (message.includes("shops_handle_uq")) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("That shop link was just taken. Choose another.", "handle_taken", "handle");
        throw e;
    }
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["audit"])(db, ctx, "user.role_changed", {
        actor: actor.userId,
        targetType: "user",
        targetId: target.id,
        metadata: {
            previousRoles: oldRoles,
            role: input.role,
            shopId,
            organizationId,
            pendingApproval,
            termsConfirmedByAdmin: creatingShop || creatingOrganization
        }
    });
    return {
        pendingApproval
    };
}
async function createAccount(db, actor, input, ctx) {
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["need"])(actor, "users.manage");
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["need"])(actor, input.kind === "reseller" ? "sellers.review" : input.kind === "supplier" ? "suppliers.review" : "users.manage");
    const now = ctx.now ?? new Date();
    const fullName = input.fullName.trim();
    if (fullName.length < 2) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Enter their name.", "invalid", "fullName");
    const email = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["emailSchema"].safeParse(input.email);
    if (!email.success) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Enter a valid email address.", "invalid", "email");
    const phone = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["phoneSchema"].safeParse(input.phone);
    if (!phone.success) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Enter a Sri Lankan mobile number, e.g. 07X XXX XXXX.", "invalid", "phone");
    const [exists] = await db.select({
        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].email, email.data));
    if (exists) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("There is already an account with this email. Find it in Users and issue a temporary password instead.", "email_taken", "email");
    let handle = "";
    if (input.kind === "staff") {
        if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["isRole"])(input.role) || !__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["STAFF_ROLES"].includes(input.role) && input.role !== "warehouse_operator" && input.role !== "courier_operator") {
            throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose a valid staff role.", "invalid", "role");
        }
        if (input.role === "super_admin" && !actor.grants.some((g)=>g.role === "super_admin")) {
            throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Only a Super Admin can create another Super Admin.", "forbidden", "role");
        }
        if (input.role === "warehouse_operator") {
            if (!input.organizationId) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Choose a supplier organisation.", "invalid", "organizationId");
            const [org] = await db.select({
                id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id
            }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id, input.organizationId));
            if (!org) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Organisation not found.", "invalid", "organizationId");
        }
    } else if (input.kind === "reseller") {
        if (input.shopName.trim().length < 3) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Shop names need at least 3 characters.", "invalid", "shopName");
        const h = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["handleSchema"].safeParse(input.handle);
        if (!h.success) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Shop link: 3–40 letters, numbers or hyphens.", "invalid", "handle");
        if (!await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["handleAvailable"])(db, h.data)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("That shop link is taken. Try another.", "handle_taken", "handle");
        handle = h.data;
    } else if (input.businessName.trim().length < 2) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Enter the business name.", "invalid", "businessName");
    const password = temporaryPassword();
    const passwordHash = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$lib$2f$crypto$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["hashPassword"])(password);
    const out = await db.transaction(async (tx)=>{
        const [u] = await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"]).values({
            email: email.data,
            passwordHash,
            fullName,
            phone: phone.data,
            status: "active",
            emailVerifiedAt: now,
            mustChangePassword: true
        }).returning({
            id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id
        });
        if (input.kind === "staff") {
            await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"]).values({
                userId: u.id,
                role: input.role,
                organizationId: input.role === "warehouse_operator" ? input.organizationId ?? null : null,
                grantedBy: actor.userId
            });
            return {
                userId: u.id,
                targetType: "user",
                targetId: u.id
            };
        }
        if (input.kind === "reseller") {
            const [s] = await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"]).values({
                ownerUserId: u.id,
                name: input.shopName.trim(),
                handle,
                status: "approved"
            }).returning({
                id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["shops"].id
            });
            await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"]).values({
                userId: u.id,
                role: "seller",
                shopId: s.id
            });
            return {
                userId: u.id,
                targetType: "shop",
                targetId: s.id
            };
        }
        const [o] = await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"]).values({
            name: input.businessName.trim(),
            contactEmail: email.data,
            contactPhone: phone.data,
            district: input.district ?? null,
            address: input.address?.trim() || null,
            status: "approved",
            reviewedBy: actor.userId,
            reviewedAt: now
        }).returning({
            id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["organizations"].id
        });
        await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"]).values({
            userId: u.id,
            role: "supplier_owner",
            organizationId: o.id
        });
        await tx.insert(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$catalog$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["warehouses"]).values({
            organizationId: o.id,
            code: "MAIN",
            name: "Main store",
            district: input.district ?? null
        });
        return {
            userId: u.id,
            targetType: "organization",
            targetId: o.id
        };
    });
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["audit"])(db, ctx, "admin.account_created", {
        actor: actor.userId,
        targetType: "user",
        targetId: out.userId,
        metadata: {
            kind: input.kind,
            [out.targetType]: out.targetId
        }
    });
    return {
        userId: out.userId,
        email: email.data,
        password
    };
}
async function issueTemporaryPassword(db, actor, userId, ctx) {
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["need"])(actor, "users.manage");
    if (!/^[0-9a-f-]{36}$/.test(userId)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Account not found.", "not_found");
    if (userId === actor.userId) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Change your own password from your account, not here.", "self");
    const [u] = await db.select({
        id: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id,
        email: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].email
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id, userId));
    if (!u) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Account not found.", "not_found");
    const roles = await db.select({
        role: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"].role
    }).from(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["userRoles"].userId, userId));
    if (roles.some((r)=>__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["STAFF_ROLES"].includes(r.role))) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]("Staff accounts reset their own password with “Forgot password”.", "staff");
    const password = temporaryPassword();
    const now = ctx.now ?? new Date();
    await db.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"]).set({
        passwordHash: await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$lib$2f$crypto$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["hashPassword"])(password),
        mustChangePassword: true,
        updatedAt: now
    }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id, u.id));
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["invalidateAllSessions"])(db, u.id);
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["audit"])(db, ctx, "admin.temporary_password", {
        actor: actor.userId,
        targetType: "user",
        targetId: u.id
    });
    return {
        email: u.email,
        password
    };
}
async function changeOwnPassword(db, userId, sessionId, newPassword, ctx) {
    const p = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["passwordSchema"].safeParse(newPassword);
    if (!p.success) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"](p.error.issues[0]?.message ?? "Choose a stronger password.", "weak", "password");
    const now = ctx.now ?? new Date();
    await db.update(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"]).set({
        passwordHash: await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$lib$2f$crypto$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["hashPassword"])(p.data),
        mustChangePassword: false,
        updatedAt: now
    }).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["users"].id, userId));
    await db.delete(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sessions"]).where((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["and"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$expressions$2f$conditions$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["eq"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sessions"].userId, userId), __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$drizzle$2d$orm$2f$sql$2f$sql$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sql"]`${__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$schema$2f$identity$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sessions"].id} <> ${sessionId}`));
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["audit"])(db, ctx, "user.password_changed", {
        actor: userId,
        targetType: "user",
        targetId: userId
    });
}
}),"[project]/src/server/auth/actions.ts [app-rsc] (ecmascript)",((__turbopack_context__) => {


return __turbopack_context__.a(async (__turbopack_handle_async_dependencies__, __turbopack_async_result__) => { try {
/* __next_internal_action_entry_do_not_use__ [{"00bd60a406b8c2d07c5c1c6bd47e41f21696f4bad9":{"name":"signOutAction"},"40accdb8f18a7af3373baa5c62a5eb8e80dc9f448a":{"name":"checkHandleAction"},"600975a2bffe80c220400d8f5d923ff68a01cf94aa":{"name":"verifyMfaAction"},"6048be32b198de7599f5dff57ed78ae84ae406a2a1":{"name":"resetPasswordAction"},"604e003303b839d8bc0b8f7d963b17c76169dd02e1":{"name":"registerSellerAction"},"607995e8f262a4d20fed9ac8ac22bc76efb98e3a1c":{"name":"resendVerificationAction"},"607b54eda8828710e23192d3f1f4e3bdf657e18d71":{"name":"verifyEmailAction"},"6083ddc12ef0aa2ba714ab50dd875b6e1b47901dfb":{"name":"changePasswordAction"},"60d0aa05f2dbda9c04f7b09db4429a925f65d0cfb3":{"name":"forgotPasswordAction"},"60d1acbf9f3ea0a0079e9adcda87de47c63a42da03":{"name":"registerCustomerAction"},"60e7df59d4a5878242f00201fda76bf4010eb83dcb":{"name":"signInAction"}},"src/server/auth/actions.ts",""] */ __turbopack_context__.s([
    "changePasswordAction",
    ()=>changePasswordAction,
    "checkHandleAction",
    ()=>checkHandleAction,
    "forgotPasswordAction",
    ()=>forgotPasswordAction,
    "registerCustomerAction",
    ()=>registerCustomerAction,
    "registerSellerAction",
    ()=>registerSellerAction,
    "resendVerificationAction",
    ()=>resendVerificationAction,
    "resetPasswordAction",
    ()=>resetPasswordAction,
    "signInAction",
    ()=>signInAction,
    "signOutAction",
    ()=>signOutAction,
    "verifyEmailAction",
    ()=>verifyEmailAction,
    "verifyMfaAction",
    ()=>verifyMfaAction
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/build/webpack/loaders/next-flight-loader/server-reference.js [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$api$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/next/dist/api/navigation.react-server.js [app-rsc] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/client/components/navigation.react-server.js [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/src/server/db/client.ts [app-rsc] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$env$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/env.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/rbac.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/service.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/session.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/src/server/auth/validation.ts [app-rsc] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$admin$2f$accounts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/admin/accounts.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/actor.ts [app-rsc] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$action$2d$validate$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/build/webpack/loaders/next-flight-loader/action-validate.js [app-rsc] (ecmascript)");
var __turbopack_async_dependencies__ = __turbopack_handle_async_dependencies__([
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__,
    __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__
]);
[__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__] = __turbopack_async_dependencies__.then ? (await __turbopack_async_dependencies__)() : __turbopack_async_dependencies__;
;
;
;
;
;
;
;
;
;
;
/** Only same-site relative paths are allowed as a post-sign-in destination (no open redirects). */ const safeNext = (v)=>{
    const s = typeof v === "string" ? v : "";
    return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : null;
};
async function signInAction(_, fd) {
    const values = {
        email: String(fd.get("email") ?? "")
    };
    const parsed = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["signInSchema"].safeParse({
        email: fd.get("email"),
        password: fd.get("password")
    });
    if (!parsed.success) return {
        fields: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["fieldErrors"])(parsed.error),
        values
    };
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const r = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["signIn"](db, parsed.data.email, parsed.data.password, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])());
    if (!r.ok) return {
        error: r.error,
        code: r.code,
        values
    };
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["setSessionCookie"])(r.value.token, r.value.expiresAt);
    if (r.value.mfa !== "none") (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])("/signin/mfa");
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])(safeNext(fd.get("next")) ?? (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["homeFor"])(r.value.grants));
}
async function registerCustomerAction(_, fd) {
    const raw = {
        fullName: String(fd.get("fullName") ?? ""),
        email: String(fd.get("email") ?? "")
    };
    const parsed = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["customerSignupSchema"].safeParse({
        ...raw,
        password: fd.get("password")
    });
    if (!parsed.success) return {
        fields: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["fieldErrors"])(parsed.error),
        values: raw
    };
    const r = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerCustomer"](await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])(), parsed.data, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])(), {
        appUrl: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$env$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["appUrl"])()
    });
    if (!r.ok) return {
        error: r.error,
        code: r.code,
        fields: r.field ? {
            [r.field]: r.error
        } : undefined,
        values: raw
    };
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])(`/verify-email?sent=1&type=customer&email=${encodeURIComponent(parsed.data.email)}`);
}
async function signOutAction() {
    const token = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sessionToken"])();
    if (token) {
        const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
        const a = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["getAuth"])();
        await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["invalidateSession"](db, token);
        if (a) await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["audit"](db, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])(), "auth.signout", {
            actor: a.user.id,
            targetType: "user",
            targetId: a.user.id
        });
    }
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["clearSessionCookie"])();
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])("/");
}
async function checkHandleAction(raw) {
    const p = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["handleSchema"].safeParse(raw);
    if (!p.success) return {
        ok: false,
        message: p.error.issues[0].message
    };
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    if (!await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["rateLimit"](db, `handle:ip:${(await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])()).ip ?? "?"}`, 120, 60_000)) return {
        ok: false,
        message: "Too many checks. Wait a minute."
    };
    return await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["handleAvailable"](db, p.data) ? {
        ok: true,
        message: "This link is free."
    } : {
        ok: false,
        message: "That link is taken. Try another."
    };
}
async function registerSellerAction(_, fd) {
    const raw = Object.fromEntries([
        "fullName",
        "email",
        "phone",
        "shopName",
        "handle",
        "district"
    ].map((k)=>[
            k,
            String(fd.get(k) ?? "")
        ]));
    const parsed = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["sellerSignupSchema"].safeParse({
        ...raw,
        password: fd.get("password"),
        acceptTerms: fd.get("acceptTerms") === "on"
    });
    if (!parsed.success) return {
        fields: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["fieldErrors"])(parsed.error),
        values: raw
    };
    const db = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])();
    const r = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerSeller"](db, parsed.data, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])(), {
        autoApprove: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$env$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["sellerAutoApprove"])(),
        appUrl: (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$env$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["appUrl"])()
    });
    if (!r.ok) return r.field ? {
        fields: {
            [r.field]: r.error
        },
        values: raw
    } : {
        error: r.error,
        values: raw
    };
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])(`/verify-email?sent=1&email=${encodeURIComponent(parsed.data.email)}`);
}
async function resendVerificationAction(_, fd) {
    const p = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["emailSchema"].safeParse(fd.get("email"));
    if (!p.success) return {
        fields: {
            email: p.error.issues[0].message
        }
    };
    await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["resendVerification"](await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])(), p.data, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])(), (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$env$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["appUrl"])());
    return {
        done: true
    };
}
async function forgotPasswordAction(_, fd) {
    const p = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["emailSchema"].safeParse(fd.get("email"));
    if (!p.success) return {
        fields: {
            email: p.error.issues[0].message
        }
    };
    await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestPasswordReset"](await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])(), p.data, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])(), (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$env$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["appUrl"])());
    return {
        done: true
    }; // identical answer whether or not the account exists
}
async function resetPasswordAction(_, fd) {
    const pw = __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$validation$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["passwordSchema"].safeParse(fd.get("password"));
    if (!pw.success) return {
        fields: {
            password: pw.error.issues[0].message
        }
    };
    if (fd.get("password") !== fd.get("confirm")) return {
        fields: {
            confirm: "The two passwords are different."
        }
    };
    const r = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["resetPassword"](await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])(), String(fd.get("token") ?? ""), pw.data, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])());
    if (!r.ok) return {
        error: r.error
    };
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["clearSessionCookie"])();
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])("/signin?reset=1");
}
async function verifyMfaAction(_, fd) {
    const a = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["getAuth"])();
    if (!a) (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])("/signin");
    const r = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["verifyMfa"](await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])(), a.user.id, a.session.sessionId, String(fd.get("code") ?? ""), (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$env$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["encryptionKey"])(), await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])());
    if (!r.ok) return r.field ? {
        fields: {
            [r.field]: r.error
        }
    } : {
        error: r.error
    };
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["homeFor"])(a.grants));
}
async function verifyEmailAction(_, fd) {
    const r = await __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$service$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["verifyEmail"](await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])(), String(fd.get("token") ?? ""), await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])());
    if (!r.ok) return {
        error: r.error
    };
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])("/signin?verified=1");
}
async function changePasswordAction(_, fd) {
    const auth = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["getAuth"])();
    if (!auth || auth.mfaPending) (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])("/signin");
    const password = String(fd.get("password") ?? ""), again = String(fd.get("confirm") ?? "");
    if (password !== again) return {
        fields: {
            confirm: "The two passwords don't match."
        }
    };
    try {
        await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$admin$2f$accounts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["changeOwnPassword"])(await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$db$2f$client$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$locals$3e$__["getDb"])(), auth.user.id, auth.session.sessionId, password, await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$session$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["requestCtx"])());
    } catch (e) {
        if (e instanceof __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$actor$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["BusinessError"]) return {
            fields: {
                password: e.message
            }
        };
        throw e;
    }
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$components$2f$navigation$2e$react$2d$server$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["redirect"])((0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["homeFor"])(auth.grants));
}
;
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$action$2d$validate$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["ensureServerEntryExports"])([
    signInAction,
    registerCustomerAction,
    signOutAction,
    checkHandleAction,
    registerSellerAction,
    resendVerificationAction,
    forgotPasswordAction,
    resetPasswordAction,
    verifyMfaAction,
    verifyEmailAction,
    changePasswordAction
]);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(signInAction, "60e7df59d4a5878242f00201fda76bf4010eb83dcb", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(registerCustomerAction, "60d1acbf9f3ea0a0079e9adcda87de47c63a42da03", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(signOutAction, "00bd60a406b8c2d07c5c1c6bd47e41f21696f4bad9", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(checkHandleAction, "40accdb8f18a7af3373baa5c62a5eb8e80dc9f448a", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(registerSellerAction, "604e003303b839d8bc0b8f7d963b17c76169dd02e1", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(resendVerificationAction, "607995e8f262a4d20fed9ac8ac22bc76efb98e3a1c", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(forgotPasswordAction, "60d0aa05f2dbda9c04f7b09db4429a925f65d0cfb3", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(resetPasswordAction, "6048be32b198de7599f5dff57ed78ae84ae406a2a1", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(verifyMfaAction, "600975a2bffe80c220400d8f5d923ff68a01cf94aa", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(verifyEmailAction, "607b54eda8828710e23192d3f1f4e3bdf657e18d71", null);
(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$build$2f$webpack$2f$loaders$2f$next$2d$flight$2d$loader$2f$server$2d$reference$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["registerServerReference"])(changePasswordAction, "6083ddc12ef0aa2ba714ab50dd875b6e1b47901dfb", null);
__turbopack_async_result__();
} catch(e) { __turbopack_async_result__(e); } }, false);}),"[project]/src/server/auth/actor.ts [app-rsc] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "BusinessError",
    ()=>BusinessError,
    "need",
    ()=>need,
    "needOrg",
    ()=>needOrg,
    "orgsWith",
    ()=>orgsWith
]);
/**
 * The user a service call acts for. Services check permissions themselves (defence in depth),
 * so a missing check in a page or action can't expose another tenant's data.
 */ var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/server/auth/rbac.ts [app-rsc] (ecmascript)");
;
function need(actor, perm) {
    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["hasPermission"])(actor.grants, perm)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["AccessDenied"]();
}
function needOrg(actor, organizationId, perm) {
    if (!(0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["canAccessOrg"])(actor.grants, organizationId, perm)) throw new __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["AccessDenied"]();
}
const orgsWith = (actor, perm)=>[
        ...new Set(actor.grants.filter((g)=>g.organizationId && (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$server$2f$auth$2f$rbac$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["canAccessOrg"])([
                g
            ], g.organizationId, perm)).map((g)=>g.organizationId))
    ];
class BusinessError extends Error {
    code;
    field;
    constructor(message, code = "invalid", field){
        super(message), this.code = code, this.field = field;
        this.name = "BusinessError";
    }
}
}),"[project]/src/server/auth/validation.ts [app-rsc] (ecmascript) <locals>",((__turbopack_context__) => {


__turbopack_context__.s([
    "customerSignupSchema",
    ()=>customerSignupSchema,
    "emailSchema",
    ()=>emailSchema,
    "fieldErrors",
    ()=>fieldErrors,
    "handleSchema",
    ()=>handleSchema,
    "passwordSchema",
    ()=>passwordSchema,
    "phoneSchema",
    ()=>phoneSchema,
    "sellerSignupSchema",
    ()=>sellerSignupSchema,
    "signInSchema",
    ()=>signInSchema,
    "slugifyHandle",
    ()=>slugifyHandle,
    "supplierSignupSchema",
    ()=>supplierSignupSchema
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-rsc] (ecmascript) <export * as z .object>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-rsc] (ecmascript) <export * as z .string>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$enum$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-rsc] (ecmascript) <export * as z .enum>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$literal$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-rsc] (ecmascript) <export * as z .literal>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$email$3e$__ = __turbopack_context__.i("[project]/node_modules/zod/v4/classic/external.js [app-rsc] (ecmascript) <export * as z .email>");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$districts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/store/districts.ts [app-rsc] (ecmascript)");
;
const emailSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().toLowerCase().max(254, "That email is too long.").pipe(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$email$3e$__["z"].email("Enter a valid email address."));
const passwordSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().min(10, "Use at least 10 characters.").max(128, "Use 128 characters or fewer.").refine((p)=>/[a-zA-Z]/.test(p) && /[0-9\W_]/.test(p), "Mix letters with numbers or symbols.");
const phoneSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().transform((p)=>p.replace(/[\s-]/g, "")).refine((p)=>/^(?:\+94|0)7\d{8}$/.test(p), "Enter a Sri Lankan mobile number, e.g. 07X XXX XXXX.");
const handleSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, "Use 3–40 letters, numbers or hyphens (not at the start or end).");
;
;
const sellerSignupSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__["z"].object({
    fullName: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().min(2, "Enter your name.").max(120),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    shopName: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().min(3, "Shop names need at least 3 characters.").max(60),
    handle: handleSchema,
    district: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$enum$3e$__["z"].enum(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$districts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["DISTRICTS"], {
        error: "Choose your district."
    }),
    acceptTerms: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$literal$3e$__["z"].literal(true, {
        error: "Please accept the reseller terms to continue."
    })
});
const customerSignupSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__["z"].object({
    fullName: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().min(2, "Enter your name.").max(120),
    email: emailSchema,
    password: passwordSchema
});
const signInSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__["z"].object({
    email: emailSchema,
    password: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().min(1, "Enter your password.").max(128)
});
const slugifyHandle = (s)=>s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
function fieldErrors(err) {
    const out = {};
    for (const i of err.issues){
        const k = String(i.path[0] ?? "_");
        out[k] ??= i.message;
    }
    return out;
}
const supplierSignupSchema = __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$object$3e$__["z"].object({
    fullName: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().min(2, "Enter your name.").max(120),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    businessName: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().min(2, "Enter your business name.").max(120),
    legalName: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().max(160).optional().default(""),
    registrationNo: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().max(60).optional().default(""),
    district: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$enum$3e$__["z"].enum(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$districts$2e$ts__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__["DISTRICTS"], {
        error: "Choose your district."
    }),
    address: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$string$3e$__["z"].string().trim().min(5, "Enter your business address.").max(300),
    acceptTerms: __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$zod$2f$v4$2f$classic$2f$external$2e$js__$5b$app$2d$rsc$5d$__$28$ecmascript$29$__$3c$export__$2a$__as__z__$2e$literal$3e$__["z"].literal(true, {
        error: "Please accept the supplier terms to continue."
    })
});
}),"[project]/src/store/districts.ts [app-rsc] (ecmascript)",((__turbopack_context__) => {


/** Sri Lanka's 25 administrative districts, for delivery addresses. */ __turbopack_context__.s([
    "DISTRICTS",
    ()=>DISTRICTS
]);
const DISTRICTS = [
    "Ampara",
    "Anuradhapura",
    "Badulla",
    "Batticaloa",
    "Colombo",
    "Galle",
    "Gampaha",
    "Hambantota",
    "Jaffna",
    "Kalutara",
    "Kandy",
    "Kegalle",
    "Kilinochchi",
    "Kurunegala",
    "Mannar",
    "Matale",
    "Matara",
    "Monaragala",
    "Mullaitivu",
    "Nuwara Eliya",
    "Polonnaruwa",
    "Puttalam",
    "Ratnapura",
    "Trincomalee",
    "Vavuniya"
];
})];})()

//# sourceMappingURL=_1sn-trm__2on9._.js.map