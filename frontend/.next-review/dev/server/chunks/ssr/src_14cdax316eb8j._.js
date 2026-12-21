(()=>{"use strict";module.exports=["[project]/src/components/store/Catalogue.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "default",
    ()=>Catalogue
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/client/app-dir/link.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/navigation.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$store$2f$ProductCard$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/store/ProductCard.tsx [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/store/data.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$state$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/store/state.tsx [app-ssr] (ecmascript)");
"use client";
;
;
;
;
;
;
;
const SORTS = [
    {
        id: "featured",
        label: "Newest"
    },
    {
        id: "low",
        label: "Price: low to high"
    },
    {
        id: "high",
        label: "Price: high to low"
    },
    {
        id: "profit",
        label: "Reseller margin",
        seller: true
    }
];
function Catalogue({ query, items: PRODUCTS, categories: CATEGORIES }) {
    const router = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useRouter"])();
    const { seller } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$state$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useStore"])();
    const catLabel = (id)=>CATEGORIES.find((c)=>c.id === id)?.label ?? id;
    const cat = CATEGORIES.some((c)=>c.id === query.cat) ? query.cat : "";
    const origin = query.origin && query.origin in __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"] ? query.origin : "";
    const sort = SORTS.some((s)=>s.id === query.sort && (!s.seller || seller)) ? query.sort : "featured";
    const rawQ = (query.q ?? "").trim().slice(0, 60);
    const q = rawQ.toLowerCase();
    const href = (patch)=>{
        const n = new URLSearchParams();
        const cur = {
            cat,
            origin,
            sort: sort === "featured" ? "" : sort,
            q: rawQ
        };
        for (const [k, v] of Object.entries(cur))if (v) n.set(k, v);
        for (const [k, v] of Object.entries(patch)){
            if (v) n.set(k, v);
            else n.delete(k);
        }
        const s = n.toString();
        return s ? `/shop?${s}` : "/shop";
    };
    const list = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useMemo"])(()=>{
        let l = PRODUCTS.filter((p)=>(!cat || p.category === cat) && (!origin || p.origin === origin) && (!q || `${p.name} ${p.blurb} ${p.brand ?? ""} ${p.categoryLabel}`.toLowerCase().includes(q)));
        if (sort === "low") l = [
            ...l
        ].sort((a, b)=>a.price - b.price);
        if (sort === "high") l = [
            ...l
        ].sort((a, b)=>b.price - a.price);
        if (sort === "profit") l = [
            ...l
        ].sort((a, b)=>b.price - (b.smart ?? b.price) - (a.price - (a.smart ?? a.price)));
        return l;
    }, [
        PRODUCTS,
        cat,
        origin,
        sort,
        q
    ]);
    const counts = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useMemo"])(()=>Object.fromEntries(CATEGORIES.map((c)=>[
                c.id,
                PRODUCTS.filter((p)=>p.category === c.id).length
            ])), [
        PRODUCTS,
        CATEGORIES
    ]);
    const title = cat ? catLabel(cat) : origin ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"][origin].label : q ? `“${rawQ}”` : "";
    // landscape photos get a double-width "feature" card when the full list is shown
    const wideAt = (i)=>!cat && !q && sort === "featured" && (i === 0 || i === 9);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["Fragment"], {
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("section", {
                className: "s-mast",
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                    className: "s-wrap s-mast__row",
                    children: [
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                            children: [
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                    className: "s-label",
                                    children: "Gloma Online catalogue · Island-wide"
                                }, void 0, false, {
                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                    lineNumber: 62,
                                    columnNumber: 13
                                }, this),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h1", {
                                    children: title ? /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["Fragment"], {
                                        children: title
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 63,
                                        columnNumber: 26
                                    }, this) : /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["Fragment"], {
                                        children: [
                                            "The ",
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("em", {
                                                children: "Cata"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 63,
                                                columnNumber: 47
                                            }, this),
                                            "logue"
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 63,
                                        columnNumber: 41
                                    }, this)
                                }, void 0, false, {
                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                    lineNumber: 63,
                                    columnNumber: 13
                                }, this),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                    children: "Imported, locally made and branded goods from verified Sri Lankan suppliers. Cash on delivery, island-wide."
                                }, void 0, false, {
                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                    lineNumber: 64,
                                    columnNumber: 13
                                }, this)
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/components/store/Catalogue.tsx",
                            lineNumber: 61,
                            columnNumber: 11
                        }, this),
                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dl", {
                            className: "s-mast__stats",
                            children: [
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                    children: [
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dt", {
                                            className: "s-label",
                                            children: "Products"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                            lineNumber: 67,
                                            columnNumber: 18
                                        }, this),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dd", {
                                            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("b", {
                                                children: PRODUCTS.length
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 67,
                                                columnNumber: 59
                                            }, this)
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                            lineNumber: 67,
                                            columnNumber: 55
                                        }, this)
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                    lineNumber: 67,
                                    columnNumber: 13
                                }, this),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                    children: [
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dt", {
                                            className: "s-label",
                                            children: "Categories"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                            lineNumber: 68,
                                            columnNumber: 18
                                        }, this),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dd", {
                                            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("b", {
                                                children: CATEGORIES.length
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 68,
                                                columnNumber: 61
                                            }, this)
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                            lineNumber: 68,
                                            columnNumber: 57
                                        }, this)
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                    lineNumber: 68,
                                    columnNumber: 13
                                }, this),
                                /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                    children: [
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dt", {
                                            className: "s-label",
                                            children: "Origins"
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                            lineNumber: 69,
                                            columnNumber: 18
                                        }, this),
                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dd", {
                                            children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("b", {
                                                children: new Set(PRODUCTS.map((p)=>p.origin).filter(Boolean)).size
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 69,
                                                columnNumber: 58
                                            }, this)
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                            lineNumber: 69,
                                            columnNumber: 54
                                        }, this)
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                    lineNumber: 69,
                                    columnNumber: 13
                                }, this)
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/components/store/Catalogue.tsx",
                            lineNumber: 66,
                            columnNumber: 11
                        }, this)
                    ]
                }, void 0, true, {
                    fileName: "[project]/src/components/store/Catalogue.tsx",
                    lineNumber: 60,
                    columnNumber: 9
                }, this)
            }, void 0, false, {
                fileName: "[project]/src/components/store/Catalogue.tsx",
                lineNumber: 59,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "s-wrap s-cat",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("aside", {
                        className: "s-rail",
                        "aria-label": "Filters",
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h2", {
                                        className: "s-label",
                                        children: "Index"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 77,
                                        columnNumber: 13
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("ul", {
                                        className: "s-index s-index--cats",
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                                    href: href({
                                                        cat: ""
                                                    }),
                                                    "aria-current": !cat ? "true" : undefined,
                                                    children: [
                                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                            className: "n",
                                                            children: "00"
                                                        }, void 0, false, {
                                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                                            lineNumber: 81,
                                                            columnNumber: 19
                                                        }, this),
                                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                            children: "All products"
                                                        }, void 0, false, {
                                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                                            lineNumber: 81,
                                                            columnNumber: 48
                                                        }, this),
                                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                            className: "c",
                                                            children: PRODUCTS.length
                                                        }, void 0, false, {
                                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                                            lineNumber: 81,
                                                            columnNumber: 73
                                                        }, this)
                                                    ]
                                                }, void 0, true, {
                                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                                    lineNumber: 80,
                                                    columnNumber: 17
                                                }, this)
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 79,
                                                columnNumber: 15
                                            }, this),
                                            CATEGORIES.map((c, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                                    children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                                        href: href({
                                                            cat: c.id
                                                        }),
                                                        "aria-current": cat === c.id ? "true" : undefined,
                                                        children: [
                                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                                className: "n",
                                                                children: String(i + 1).padStart(2, "0")
                                                            }, void 0, false, {
                                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                                lineNumber: 87,
                                                                columnNumber: 21
                                                            }, this),
                                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                                children: [
                                                                    c.label,
                                                                    c.si && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("small", {
                                                                        children: c.si
                                                                    }, void 0, false, {
                                                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                                                        lineNumber: 88,
                                                                        columnNumber: 45
                                                                    }, this)
                                                                ]
                                                            }, void 0, true, {
                                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                                lineNumber: 88,
                                                                columnNumber: 21
                                                            }, this),
                                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                                className: "c",
                                                                children: counts[c.id]
                                                            }, void 0, false, {
                                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                                lineNumber: 89,
                                                                columnNumber: 21
                                                            }, this)
                                                        ]
                                                    }, void 0, true, {
                                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                                        lineNumber: 86,
                                                        columnNumber: 19
                                                    }, this)
                                                }, c.id, false, {
                                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                                    lineNumber: 85,
                                                    columnNumber: 17
                                                }, this))
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 78,
                                        columnNumber: 13
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                lineNumber: 76,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "s-rail__origins",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h2", {
                                        className: "s-label",
                                        children: "Origin"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 96,
                                        columnNumber: 13
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("ul", {
                                        className: "s-index",
                                        children: Object.keys(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"]).map((o, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("li", {
                                                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                                    href: href({
                                                        origin: origin === o ? "" : o
                                                    }),
                                                    "aria-current": origin === o ? "true" : undefined,
                                                    children: [
                                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                            className: "n",
                                                            children: String.fromCharCode(65 + i)
                                                        }, void 0, false, {
                                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                                            lineNumber: 101,
                                                            columnNumber: 21
                                                        }, this),
                                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                            children: [
                                                                __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"][o].label,
                                                                __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"][o].si && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("small", {
                                                                    children: __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"][o].si
                                                                }, void 0, false, {
                                                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                                                    lineNumber: 102,
                                                                    columnNumber: 63
                                                                }, this)
                                                            ]
                                                        }, void 0, true, {
                                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                                            lineNumber: 102,
                                                            columnNumber: 21
                                                        }, this),
                                                        /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                                                            className: "c",
                                                            children: PRODUCTS.filter((p)=>p.origin === o).length
                                                        }, void 0, false, {
                                                            fileName: "[project]/src/components/store/Catalogue.tsx",
                                                            lineNumber: 103,
                                                            columnNumber: 21
                                                        }, this)
                                                    ]
                                                }, void 0, true, {
                                                    fileName: "[project]/src/components/store/Catalogue.tsx",
                                                    lineNumber: 100,
                                                    columnNumber: 19
                                                }, this)
                                            }, o, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 99,
                                                columnNumber: 17
                                            }, this))
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 97,
                                        columnNumber: 13
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                lineNumber: 95,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/store/Catalogue.tsx",
                        lineNumber: 75,
                        columnNumber: 9
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                        children: [
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "s-tools",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        className: "s-chips",
                                        role: "group",
                                        "aria-label": "Origin",
                                        children: [
                                            "",
                                            "imported",
                                            "local",
                                            "branded"
                                        ].filter((o)=>!o || PRODUCTS.some((p)=>p.origin === o)).map((o)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                                className: "s-chip",
                                                href: href({
                                                    origin: o
                                                }),
                                                "aria-pressed": origin === o,
                                                children: o ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"][o].label : "All origins"
                                            }, o || "all", false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 115,
                                                columnNumber: 17
                                            }, this))
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 113,
                                        columnNumber: 13
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        style: {
                                            display: "flex",
                                            alignItems: "center",
                                            gap: ".8rem"
                                        },
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                                className: "s-tools__count",
                                                "aria-live": "polite",
                                                children: [
                                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("b", {
                                                        children: list.length
                                                    }, void 0, false, {
                                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                                        lineNumber: 121,
                                                        columnNumber: 64
                                                    }, this),
                                                    " of ",
                                                    PRODUCTS.length
                                                ]
                                            }, void 0, true, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 121,
                                                columnNumber: 15
                                            }, this),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("label", {
                                                className: "sr-only",
                                                htmlFor: "s-sort",
                                                children: "Sort by"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 122,
                                                columnNumber: 15
                                            }, this),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("select", {
                                                id: "s-sort",
                                                className: "s-select",
                                                value: sort,
                                                onChange: (e)=>router.push(href({
                                                        sort: e.target.value === "featured" ? "" : e.target.value
                                                    }), {
                                                        scroll: false
                                                    }),
                                                children: SORTS.filter((s)=>!s.seller || seller).map((s)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("option", {
                                                        value: s.id,
                                                        children: s.label
                                                    }, s.id, false, {
                                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                                        lineNumber: 124,
                                                        columnNumber: 70
                                                    }, this))
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 123,
                                                columnNumber: 15
                                            }, this)
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 120,
                                        columnNumber: 13
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                lineNumber: 112,
                                columnNumber: 11
                            }, this),
                            PRODUCTS.length === 0 ? /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "s-empty s-empty--catalogue",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h2", {
                                        children: "No products available yet"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 131,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        children: "We're reviewing supplier listings and prices. Products will appear here as soon as they're approved and ready to order."
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 132,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        className: "s-empty__prompt",
                                        children: "Interested in selling on Gloma?"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 133,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                        className: "s-empty__actions",
                                        children: [
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                                className: "s-btn s-btn--ink s-btn--sm",
                                                href: "/supplier-signup",
                                                children: "Become a supplier"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 135,
                                                columnNumber: 17
                                            }, this),
                                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                                className: "s-btn s-btn--line s-btn--sm",
                                                href: "/create-shop",
                                                children: "Open a reseller shop"
                                            }, void 0, false, {
                                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                                lineNumber: 136,
                                                columnNumber: 17
                                            }, this)
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 134,
                                        columnNumber: 15
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                lineNumber: 130,
                                columnNumber: 13
                            }, this) : list.length === 0 ? /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "s-empty",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h2", {
                                        children: "Nothing matches yet"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 141,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                                        children: "Try another word, or clear the filters."
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 142,
                                        columnNumber: 15
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                        className: "s-btn s-btn--ink s-btn--sm",
                                        href: "/shop",
                                        style: {
                                            marginTop: "1.2rem"
                                        },
                                        children: "Clear filters"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 143,
                                        columnNumber: 15
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                lineNumber: 140,
                                columnNumber: 13
                            }, this) : /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "s-grid",
                                children: list.map((p, i)=>/*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$store$2f$ProductCard$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                                        p: p,
                                        wide: wideAt(i) && p.ratio > 1.2,
                                        priority: i < 3
                                    }, p.id, false, {
                                        fileName: "[project]/src/components/store/Catalogue.tsx",
                                        lineNumber: 147,
                                        columnNumber: 35
                                    }, this))
                            }, void 0, false, {
                                fileName: "[project]/src/components/store/Catalogue.tsx",
                                lineNumber: 146,
                                columnNumber: 13
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/store/Catalogue.tsx",
                        lineNumber: 111,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/store/Catalogue.tsx",
                lineNumber: 74,
                columnNumber: 7
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/store/Catalogue.tsx",
        lineNumber: 58,
        columnNumber: 5
    }, this);
}
}),"[project]/src/components/store/ProductCard.tsx [app-ssr] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "ProductImg",
    ()=>ProductImg,
    "default",
    ()=>ProductCard,
    "lineFor",
    ()=>lineFor
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/client/app-dir/link.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$Icons$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/components/ui/Icons.tsx [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/store/data.ts [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$state$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/store/state.tsx [app-ssr] (ecmascript)");
"use client";
;
;
;
;
;
;
function ProductImg({ p, sizes, className, priority, base }) {
    const img = base?.base ?? p.img;
    const w = base?.w ?? 600, h = base ? base.h : Math.round(600 / p.ratio);
    if (!img) return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
        className: `${className ?? ""} s-noimg`,
        role: "img",
        "aria-label": `${p.name} (no photo yet)`
    }, void 0, false, {
        fileName: "[project]/src/components/store/ProductCard.tsx",
        lineNumber: 13,
        columnNumber: 20
    }, this);
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("img", {
        className: className,
        src: `${img}-sm.webp`,
        srcSet: `${img}-sm.webp 600w, ${img}.webp 1200w`,
        sizes: sizes,
        alt: p.name,
        width: base ? w : 600,
        height: base ? h : Math.round(600 / p.ratio),
        loading: priority ? "eager" : "lazy",
        decoding: "async",
        fetchPriority: priority ? "high" : undefined
    }, void 0, false, {
        fileName: "[project]/src/components/store/ProductCard.tsx",
        lineNumber: 15,
        columnNumber: 5
    }, this);
}
function lineFor(p, v) {
    return {
        variantId: v.id,
        productId: p.id,
        name: p.name,
        option: p.variants.length > 1 ? v.label : "",
        price: v.price,
        img: p.img ? `${p.img}-sm.webp` : "",
        tint: p.tint,
        href: p.href,
        shop: p.shop?.handle ?? null,
        max: v.stock
    };
}
/** "Rs 3,950.00": cards always show two decimals, like smarttime.lk. */ const money = (n)=>`Rs ${n.toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;
function ProductCard({ p, priority = false }) {
    const { add, seller } = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$state$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useStore"])();
    const [done, setDone] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(false);
    const inStock = p.variants.filter((v)=>v.stock > 0);
    const single = p.variants.length === 1;
    const origin = p.origin ? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"][p.origin].si ?? __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$store$2f$data$2e$ts__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["ORIGINS"][p.origin].label : p.categoryLabel;
    const onAdd = ()=>{
        add(lineFor(p, inStock[0]));
        setDone(true);
        window.setTimeout(()=>setDone(false), 1400);
    };
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("article", {
        className: "lp-card pc2",
        children: [
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("p", {
                className: "lp-card__origin",
                lang: p.origin ? "si" : undefined,
                children: origin
            }, void 0, false, {
                fileName: "[project]/src/components/store/ProductCard.tsx",
                lineNumber: 61,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("h3", {
                className: "lp-card__name",
                children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                    href: p.href,
                    children: p.name
                }, void 0, false, {
                    fileName: "[project]/src/components/store/ProductCard.tsx",
                    lineNumber: 62,
                    columnNumber: 37
                }, this)
            }, void 0, false, {
                fileName: "[project]/src/components/store/ProductCard.tsx",
                lineNumber: 62,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                className: "lp-card__img",
                href: p.href,
                tabIndex: -1,
                "aria-hidden": "true",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(ProductImg, {
                        p: p,
                        sizes: "(max-width: 900px) 50vw, 25vw",
                        priority: priority
                    }, void 0, false, {
                        fileName: "[project]/src/components/store/ProductCard.tsx",
                        lineNumber: 64,
                        columnNumber: 9
                    }, this),
                    inStock.length === 0 && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                        className: "lp-card__tag pc2__off",
                        children: "Sold out"
                    }, void 0, false, {
                        fileName: "[project]/src/components/store/ProductCard.tsx",
                        lineNumber: 65,
                        columnNumber: 34
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/store/ProductCard.tsx",
                lineNumber: 63,
                columnNumber: 7
            }, this),
            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "lp-card__row",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dl", {
                        className: "lp-card__facts",
                        children: [
                            p.original !== undefined && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                className: "lp-card__was",
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dt", {
                                        children: "Original Price:"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 69,
                                        columnNumber: 70
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dd", {
                                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("s", {
                                            children: money(p.original)
                                        }, void 0, false, {
                                            fileName: "[project]/src/components/store/ProductCard.tsx",
                                            lineNumber: 69,
                                            columnNumber: 98
                                        }, this)
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 69,
                                        columnNumber: 94
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/ProductCard.tsx",
                                lineNumber: 69,
                                columnNumber: 40
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dt", {
                                        children: "Selling Price:"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 70,
                                        columnNumber: 16
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dd", {
                                        children: [
                                            !single && "from ",
                                            money(p.price)
                                        ]
                                    }, void 0, true, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 70,
                                        columnNumber: 39
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/ProductCard.tsx",
                                lineNumber: 70,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dt", {
                                        children: "Stock:"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 71,
                                        columnNumber: 16
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dd", {
                                        children: p.stock
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 71,
                                        columnNumber: 31
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/ProductCard.tsx",
                                lineNumber: 71,
                                columnNumber: 11
                            }, this),
                            /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                                children: [
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dt", {
                                        children: "Warranty:"
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 72,
                                        columnNumber: 16
                                    }, this),
                                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("dd", {
                                        children: p.warranty ?? ""
                                    }, void 0, false, {
                                        fileName: "[project]/src/components/store/ProductCard.tsx",
                                        lineNumber: 72,
                                        columnNumber: 34
                                    }, this)
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/components/store/ProductCard.tsx",
                                lineNumber: 72,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/store/ProductCard.tsx",
                        lineNumber: 68,
                        columnNumber: 9
                    }, this),
                    single && inStock.length > 0 ? /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("button", {
                        className: `lp-cartbtn${done ? " lp-cartbtn--done" : ""}`,
                        type: "button",
                        onClick: onAdd,
                        "aria-label": done ? `${p.name} added to cart` : `Add ${p.name} to cart`,
                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$Icons$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["Icon"], {
                            id: done ? "check" : "cartPlus",
                            size: 22
                        }, void 0, false, {
                            fileName: "[project]/src/components/store/ProductCard.tsx",
                            lineNumber: 76,
                            columnNumber: 13
                        }, this)
                    }, void 0, false, {
                        fileName: "[project]/src/components/store/ProductCard.tsx",
                        lineNumber: 75,
                        columnNumber: 11
                    }, this) : /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$client$2f$app$2d$dir$2f$link$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["default"], {
                        className: `lp-cartbtn${inStock.length ? "" : " pc2__btn-off"}`,
                        href: p.href,
                        "aria-label": inStock.length ? `Choose an option of ${p.name}` : `${p.name} is sold out`,
                        children: /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$src$2f$components$2f$ui$2f$Icons$2e$tsx__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["Icon"], {
                            id: inStock.length ? "cartPlus" : "chevron",
                            size: 22
                        }, void 0, false, {
                            fileName: "[project]/src/components/store/ProductCard.tsx",
                            lineNumber: 80,
                            columnNumber: 13
                        }, this)
                    }, void 0, false, {
                        fileName: "[project]/src/components/store/ProductCard.tsx",
                        lineNumber: 79,
                        columnNumber: 11
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/store/ProductCard.tsx",
                lineNumber: 67,
                columnNumber: 7
            }, this),
            seller && p.smart !== undefined && /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("div", {
                className: "lp-card__pills",
                children: [
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                        className: "lp-pill lp-pill--smart",
                        children: [
                            "Company price: ",
                            money(p.smart)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/store/ProductCard.tsx",
                        lineNumber: 86,
                        columnNumber: 11
                    }, this),
                    /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])("span", {
                        className: "lp-pill lp-pill--profit",
                        children: [
                            "Profit: ",
                            money(Math.round((p.price - p.smart) * 100) / 100)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/components/store/ProductCard.tsx",
                        lineNumber: 87,
                        columnNumber: 11
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/components/store/ProductCard.tsx",
                lineNumber: 85,
                columnNumber: 9
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/src/components/store/ProductCard.tsx",
        lineNumber: 60,
        columnNumber: 5
    }, this);
}
}),"[project]/src/store/data.ts [app-ssr] (ecmascript)",((__turbopack_context__) => {


/**
 * SAMPLE DATA for the store and seller redesign.
 * Products, prices, orders, customers and payouts below are invented examples, not records
 * from smarttime.lk. Photos are licensed from Pexels (docs/ASSET_LICENSES.md).
 * Replace this file with calls to the real backend when the redesign is connected.
 */ __turbopack_context__.s([
    "CATEGORIES",
    ()=>CATEGORIES,
    "DELIVERY_FEE",
    ()=>DELIVERY_FEE,
    "ORDERS",
    ()=>ORDERS,
    "ORIGINS",
    ()=>ORIGINS,
    "PAYOUTS",
    ()=>PAYOUTS,
    "PRODUCTS",
    ()=>PRODUCTS,
    "SAMPLE_TODAY",
    ()=>SAMPLE_TODAY,
    "SELLER",
    ()=>SELLER,
    "STATUS",
    ()=>STATUS,
    "WEEKLY_PROFIT",
    ()=>WEEKLY_PROFIT,
    "bySlug",
    ()=>bySlug,
    "catLabel",
    ()=>catLabel,
    "fmtDate",
    ()=>fmtDate,
    "fmtMonth",
    ()=>fmtMonth,
    "fmtTime",
    ()=>fmtTime,
    "margin",
    ()=>margin,
    "orderProfit",
    ()=>orderProfit,
    "orderTotal",
    ()=>orderTotal,
    "photosOf",
    ()=>photosOf,
    "productNo",
    ()=>productNo,
    "profit",
    ()=>profit,
    "rs",
    ()=>rs,
    "thumb",
    ()=>thumb
]);
const ORIGINS = {
    imported: {
        label: "Imported"
    },
    local: {
        label: "Locally made"
    },
    branded: {
        label: "Branded"
    }
};
const CATEGORIES = [
    {
        id: "mobile",
        label: "Mobile accessories",
        icon: "phone"
    },
    {
        id: "watches",
        label: "Smart watches",
        icon: "watch"
    },
    {
        id: "electronics",
        label: "Electronics",
        icon: "plane"
    },
    {
        id: "automotive",
        label: "Automotive",
        icon: "car"
    },
    {
        id: "security",
        label: "Security cameras",
        icon: "camera"
    },
    {
        id: "kitchen",
        label: "Kitchen appliances",
        icon: "kettle"
    },
    {
        id: "home",
        label: "Home appliances",
        icon: "home"
    },
    {
        id: "fashion",
        label: "Fashion",
        icon: "shirt"
    },
    {
        id: "beauty",
        label: "Health & beauty",
        icon: "sparkle"
    },
    {
        id: "kids",
        label: "Kids & toys",
        icon: "toy"
    },
    {
        id: "tools",
        label: "Tools & hardware",
        icon: "grid"
    }
];
const p = (o)=>({
        ...o,
        img: o.img ?? `/products/${o.slug}`
    });
const PRODUCTS = [
    p({
        slug: "earbuds",
        name: "Wireless Earbuds with Noise Cancelling",
        category: "mobile",
        origin: "imported",
        price: 6950,
        was: 8500,
        smart: 5400,
        stock: 24,
        warranty: "6 months",
        tint: "#f4e64a",
        ratio: 4 / 3,
        blurb: "Compact in-ear buds with active noise cancelling and a pocket charging case.",
        details: [
            "Active noise cancelling with transparency mode",
            "Up to 6 h per charge, 24 h with the case",
            "USB-C charging",
            "Touch controls for calls and music"
        ]
    }),
    p({
        slug: "smartwatch",
        name: "Smart Watch Active, White Strap",
        category: "watches",
        origin: "imported",
        price: 8900,
        was: 10500,
        smart: 7100,
        stock: 15,
        warranty: "1 year",
        tint: "#e7e8ea",
        ratio: 1800 / 2319,
        blurb: "Square-face fitness watch with heart-rate tracking and call notifications.",
        details: [
            "1.8 inch touch display",
            "Heart rate, steps and sleep tracking",
            "Call and message alerts",
            "Up to 7 days battery"
        ]
    }),
    p({
        slug: "phone-holder",
        name: "Magnetic Car Phone Holder",
        category: "automotive",
        origin: "imported",
        price: 2450,
        smart: 1750,
        stock: 60,
        warranty: "3 months",
        tint: "#d9d4cc",
        ratio: 2 / 3,
        blurb: "Air-vent mount with a strong magnet: snap the phone on, pull it off one-handed.",
        details: [
            "Fits most air vents",
            "360° rotation",
            "Metal plates included",
            "Aluminium body"
        ]
    }),
    p({
        slug: "car-vacuum",
        name: "Cordless Car Vacuum Cleaner",
        category: "automotive",
        origin: "imported",
        price: 7800,
        smart: 6200,
        stock: 12,
        warranty: "6 months",
        tint: "#d8d6cf",
        ratio: 1800 / 1192,
        blurb: "Handheld vacuum for seats, mats and boot, with a crevice nozzle.",
        details: [
            "Rechargeable, cordless",
            "Washable filter",
            "Crevice and brush nozzles",
            "Charges in about 3 hours"
        ]
    }),
    p({
        slug: "cctv",
        name: "Outdoor Bullet CCTV Camera, Pair",
        category: "security",
        origin: "imported",
        price: 18500,
        was: 21000,
        smart: 15200,
        stock: 8,
        warranty: "1 year",
        tint: "#cfe0f5",
        ratio: 3 / 2,
        blurb: "Two weatherproof bullet cameras for gates, driveways and shop fronts.",
        details: [
            "1080p recording",
            "Night vision",
            "Weatherproof housing",
            "Wall mounts included"
        ]
    }),
    p({
        slug: "kettle",
        name: "Glass Electric Kettle 1.8 L",
        category: "kitchen",
        origin: "imported",
        price: 5450,
        smart: 4300,
        stock: 30,
        warranty: "1 year",
        tint: "#eceef0",
        ratio: 3 / 2,
        blurb: "Borosilicate glass kettle with a blue-lit boil and auto shut-off.",
        details: [
            "1.8 litre capacity",
            "Auto shut-off and boil-dry protection",
            "360° cordless base",
            "Removable filter"
        ]
    }),
    p({
        slug: "blender",
        name: "Countertop Blender 1.5 L",
        category: "kitchen",
        origin: "imported",
        price: 9750,
        was: 11900,
        smart: 7900,
        stock: 14,
        warranty: "1 year",
        tint: "#f0f0ee",
        ratio: 3 / 4,
        blurb: "Glass-jar blender for smoothies, sambol bases and crushed ice.",
        details: [
            "1.5 litre jar",
            "Two speeds and pulse",
            "Stainless steel blades",
            "Non-slip feet"
        ]
    }),
    p({
        slug: "table-fan",
        name: "Retro Desk Fan",
        category: "home",
        origin: "imported",
        price: 4950,
        smart: 3900,
        stock: 22,
        warranty: "6 months",
        tint: "#e6e1d9",
        ratio: 2 / 3,
        blurb: "Quiet two-speed desk fan with a vintage cream finish.",
        details: [
            "Two speeds",
            "Tilting head",
            "Low-noise motor",
            "Stable weighted base"
        ]
    }),
    p({
        slug: "linen-shirt",
        name: "Linen Band-Collar Shirt",
        category: "fashion",
        origin: "local",
        price: 4250,
        smart: 3500,
        stock: 40,
        tint: "#e9e4dc",
        ratio: 2 / 3,
        blurb: "Breathable linen shirt cut for Sri Lankan weather. Sewn locally.",
        details: [
            "Linen-cotton blend",
            "Band collar, half placket",
            "Sizes S to XXL",
            "Machine washable"
        ]
    }),
    p({
        slug: "perfume",
        name: "Eau de Parfum Duo, 2 × 50 ml",
        category: "beauty",
        origin: "imported",
        price: 6500,
        was: 7800,
        smart: 5100,
        stock: 18,
        tint: "#f3eeea",
        ratio: 2 / 3,
        blurb: "A warm amber and a fresh floral in two glass bottles.",
        details: [
            "2 × 50 ml",
            "Long-lasting eau de parfum",
            "Gift-ready",
            "For him and her"
        ]
    }),
    p({
        slug: "serum",
        name: "Vitamin C Face Serum 30 ml",
        category: "beauty",
        origin: "local",
        price: 2850,
        smart: 2100,
        stock: 45,
        tint: "#e8e6e3",
        ratio: 3 / 4,
        blurb: "Lightweight daily serum with a glass dropper.",
        details: [
            "30 ml",
            "Vitamin C and hyaluronic acid",
            "Fragrance-free",
            "Made in Sri Lanka"
        ]
    }),
    p({
        slug: "canvas-backpack",
        name: "Waxed Canvas Laptop Backpack",
        category: "fashion",
        origin: "imported",
        price: 7250,
        smart: 5800,
        stock: 16,
        warranty: "3 months",
        tint: "#e3d6c3",
        ratio: 2 / 3,
        blurb: "Water-resistant canvas pack with a padded 15-inch laptop sleeve.",
        details: [
            "Fits 15.6 inch laptops",
            "Water-resistant waxed canvas",
            "Leather-look front pocket",
            "Adjustable straps"
        ]
    }),
    p({
        slug: "clay-pot",
        name: "Handmade Clay Cooking Pot",
        category: "kitchen",
        origin: "local",
        price: 1950,
        smart: 1400,
        stock: 35,
        tint: "#e5d2bf",
        ratio: 2 / 3,
        blurb: "Traditional clay pot for curries, hand-thrown by local potters.",
        details: [
            "Natural terracotta",
            "Seasoned before dispatch",
            "About 2 litres",
            "Gas and firewood safe"
        ]
    }),
    p({
        slug: "wooden-animals",
        name: "Wooden Animal Toy Set",
        category: "kids",
        origin: "local",
        price: 2650,
        smart: 1950,
        stock: 26,
        tint: "#efece6",
        ratio: 2 / 3,
        blurb: "Smooth hand-finished wooden animals for little hands.",
        details: [
            "Set of 4 animals",
            "Child-safe finish",
            "Ages 2+",
            "Made in Sri Lanka"
        ]
    }),
    p({
        slug: "drone",
        name: "Foldable Camera Drone 4K",
        category: "electronics",
        origin: "imported",
        price: 48500,
        was: 54000,
        smart: 41000,
        stock: 5,
        warranty: "1 year",
        tint: "#dfe6ea",
        ratio: 3 / 2,
        blurb: "Foldable drone with a stabilised 4K camera and return-to-home.",
        details: [
            "4K camera on a 3-axis gimbal",
            "Up to 25 min flight",
            "GPS return-to-home",
            "Folds to fit a bag"
        ]
    }),
    p({
        slug: "tool-kit",
        name: "Mechanic Tool Kit, 82 Pieces",
        category: "tools",
        origin: "imported",
        price: 12900,
        smart: 10400,
        stock: 10,
        warranty: "6 months",
        tint: "#d7d2c9",
        ratio: 3 / 2,
        blurb: "Sockets, spanners, pliers and bits in one carry case.",
        details: [
            "82 pieces",
            "Chrome vanadium steel",
            "Ratchet with quick release",
            "Hard carry case"
        ]
    }),
    p({
        slug: "kids-set",
        name: "Kids Tee & Shorts Set",
        category: "kids",
        origin: "local",
        price: 2450,
        smart: 1800,
        stock: 50,
        tint: "#cdeee8",
        ratio: 1,
        blurb: "Soft printed tee with cotton shorts, sewn locally.",
        details: [
            "100% cotton",
            "Ages 2 to 10",
            "Elastic waist",
            "Colour-fast print"
        ]
    }),
    p({
        slug: "speaker",
        name: "Pocket Bluetooth Speaker",
        category: "mobile",
        origin: "imported",
        price: 3250,
        smart: 2450,
        stock: 38,
        warranty: "6 months",
        tint: "#e9ebee",
        ratio: 3 / 2,
        blurb: "Palm-sized speaker with clear sound and 8 hours of play.",
        details: [
            "Bluetooth 5.0",
            "Up to 8 h playtime",
            "Built-in mic for calls",
            "USB-C charging"
        ]
    }),
    p({
        slug: "sunglasses",
        name: "Polarised Sunglasses, 2 Pairs",
        category: "fashion",
        origin: "imported",
        price: 3900,
        smart: 2900,
        stock: 28,
        tint: "#eeeeee",
        ratio: 2 / 3,
        blurb: "Two acetate frames with polarised lenses: classic tortoise and red.",
        details: [
            "Polarised UV400 lenses",
            "Acetate frames",
            "Two pairs per pack",
            "Soft cases included"
        ]
    }),
    p({
        slug: "power-bank",
        name: "Slim Power Bank 10,000 mAh",
        category: "mobile",
        origin: "imported",
        price: 4850,
        was: 5600,
        smart: 3700,
        stock: 42,
        warranty: "6 months",
        tint: "#f4f5f6",
        ratio: 3 / 2,
        blurb: "Thin aluminium power bank that charges a phone about twice over.",
        details: [
            "10,000 mAh capacity",
            "USB-C in and out, plus one USB-A port",
            "Aluminium shell",
            "Charge level lights"
        ]
    }),
    p({
        slug: "wall-charger",
        name: "Fast Wall Charger 20 W",
        category: "mobile",
        origin: "imported",
        price: 1950,
        smart: 1350,
        stock: 80,
        warranty: "3 months",
        tint: "#dfe1dc",
        ratio: 2 / 3,
        blurb: "Compact single-port charger with a 1 m USB cable in the box.",
        details: [
            "20 W output",
            "Sri Lankan three-pin adapter included",
            "1 m USB cable",
            "Over-heat protection"
        ]
    }),
    p({
        slug: "fitness-band",
        name: "Fitness Band with Heart-Rate",
        category: "watches",
        origin: "imported",
        price: 5250,
        was: 6200,
        smart: 4100,
        stock: 30,
        warranty: "6 months",
        tint: "#d9d8d4",
        ratio: 1200 / 1654,
        blurb: "Light, water-resistant band that counts steps, sleep and heart rate.",
        details: [
            "Colour touch screen",
            "Steps, sleep and heart-rate tracking",
            "Call and message alerts from your phone",
            "Up to 10 days per charge"
        ]
    }),
    p({
        slug: "headphones",
        name: "Wireless Over-Ear Headphones",
        category: "electronics",
        origin: "imported",
        price: 11500,
        was: 13500,
        smart: 9200,
        stock: 12,
        warranty: "1 year",
        tint: "#e3e6e4",
        ratio: 2 / 3,
        blurb: "Cushioned over-ear headphones with noise cancelling and a folding frame.",
        details: [
            "Active noise cancelling",
            "Up to 30 h per charge",
            "Bluetooth 5.3 with a 3.5 mm cable for wired use",
            "Folds flat into the travel case"
        ]
    }),
    p({
        slug: "keyboard",
        name: "Slim Wireless Keyboard",
        category: "electronics",
        origin: "imported",
        price: 6450,
        smart: 5100,
        stock: 20,
        warranty: "6 months",
        tint: "#d5dbdc",
        ratio: 3 / 2,
        blurb: "Low-profile keyboard that pairs with a laptop, tablet or phone.",
        details: [
            "Bluetooth, switch between 3 devices",
            "Quiet scissor keys",
            "Rechargeable over USB-C",
            "Works with Windows, macOS, Android and iOS"
        ]
    }),
    p({
        slug: "tyre-inflator",
        name: "Portable Tyre Inflator 12 V",
        category: "automotive",
        origin: "imported",
        price: 6900,
        smart: 5400,
        stock: 18,
        warranty: "6 months",
        tint: "#e4e1dd",
        ratio: 1200 / 798,
        blurb: "Plugs into the car's 12 V socket to top up car, bike and scooter tyres.",
        details: [
            "Pressure gauge on the front",
            "3 m power cable",
            "Nozzle adapters for balls and bicycles",
            "Carry case"
        ]
    }),
    p({
        slug: "indoor-camera",
        name: "Indoor Wi-Fi Camera, Pan & Tilt",
        category: "security",
        origin: "imported",
        price: 8750,
        was: 9900,
        smart: 7000,
        stock: 16,
        warranty: "1 year",
        tint: "#eff0f2",
        ratio: 4 / 3,
        blurb: "Watch your home from your phone: turns to follow movement, with night vision.",
        details: [
            "1080p video",
            "Pan 355°, tilt 90°",
            "Night vision and two-way talk",
            "Records to a microSD card (not included)"
        ]
    }),
    p({
        slug: "air-fryer",
        name: "Air Fryer 5 L",
        category: "kitchen",
        origin: "imported",
        price: 17900,
        was: 19900,
        smart: 14800,
        stock: 10,
        warranty: "1 year",
        tint: "#dfe1dc",
        ratio: 3 / 2,
        blurb: "Crisp chicken, fries and vegetables with little or no oil.",
        details: [
            "5 L non-stick basket",
            "Timer and temperature dial up to 200 °C",
            "Basket and rack wash in the sink",
            "1500 W"
        ]
    }),
    p({
        slug: "ceramic-mugs",
        name: "Handmade Clay Mugs, Set of 4",
        category: "kitchen",
        origin: "local",
        price: 3600,
        smart: 2700,
        stock: 24,
        tint: "#e8e5e1",
        ratio: 3 / 2,
        blurb: "Wheel-thrown mugs in natural terracotta and cream glazes.",
        details: [
            "Four 300 ml mugs",
            "Food-safe glaze",
            "Each one slightly different",
            "Hand wash recommended"
        ]
    }),
    p({
        slug: "steam-iron",
        name: "Steam Iron 2000 W",
        category: "home",
        origin: "imported",
        price: 5650,
        smart: 4400,
        stock: 26,
        warranty: "1 year",
        tint: "#f0f2f5",
        ratio: 2 / 3,
        blurb: "Non-stick soleplate with steady steam for cottons and linens.",
        details: [
            "2000 W",
            "Steam, dry and spray modes",
            "Self-clean and anti-drip",
            "2 m cord"
        ]
    }),
    p({
        slug: "humidifier",
        name: "Cool-Mist Humidifier & Diffuser",
        category: "home",
        origin: "imported",
        price: 4350,
        smart: 3300,
        stock: 32,
        warranty: "6 months",
        tint: "#e8ded6",
        ratio: 2 / 3,
        blurb: "Quiet mist for air-conditioned rooms, with a few drops of oil if you like.",
        details: [
            "500 ml tank, up to 10 h",
            "Two mist levels",
            "Turns off when the tank is empty",
            "Soft night light"
        ]
    }),
    p({
        slug: "desk-lamp",
        name: "Rechargeable Mushroom Desk Lamp",
        category: "home",
        origin: "imported",
        price: 3950,
        smart: 2950,
        stock: 34,
        warranty: "6 months",
        tint: "#dcdedc",
        ratio: 2 / 3,
        blurb: "Cordless lamp with three warm-to-cool light settings.",
        details: [
            "Touch dimmer",
            "Up to 8 h per charge",
            "USB-C charging",
            "Height 30 cm"
        ]
    }),
    p({
        slug: "batik-sarong",
        name: "Hand-Dyed Batik Sarong",
        category: "fashion",
        origin: "local",
        price: 3250,
        smart: 2400,
        stock: 36,
        tint: "#e6d9c8",
        ratio: 3 / 2,
        blurb: "Soft cotton sarong, wax-resist dyed by hand in earthy brown and gold.",
        details: [
            "100% cotton",
            "About 2 m × 1.1 m",
            "Each piece is slightly different",
            "Hand wash in cold water"
        ]
    }),
    p({
        slug: "leather-wallet",
        name: "Leather Bifold Wallet",
        category: "fashion",
        origin: "local",
        price: 2950,
        smart: 2150,
        stock: 40,
        tint: "#ddd3c8",
        ratio: 3 / 4,
        blurb: "Slim wallet in tan leather, stitched by hand.",
        details: [
            "Genuine leather",
            "6 card slots and a note pocket",
            "Hand-stitched edges",
            "Gift box"
        ]
    }),
    p({
        slug: "hair-dryer",
        name: "Compact Hair Dryer 1600 W",
        category: "beauty",
        origin: "imported",
        price: 3450,
        smart: 2600,
        stock: 28,
        warranty: "6 months",
        tint: "#e2e2e2",
        ratio: 4 / 3,
        blurb: "Light dryer with a coiled cord, for the dressing table or travel.",
        details: [
            "1600 W",
            "Two heat and two speed settings",
            "Cool-shot button",
            "Concentrator nozzle"
        ]
    }),
    p({
        slug: "herbal-soap",
        name: "Herbal Soap Bars, Pack of 5",
        category: "beauty",
        origin: "local",
        price: 1850,
        smart: 1300,
        stock: 60,
        tint: "#ececed",
        ratio: 2 / 3,
        blurb: "Cold-process soaps made in small batches with coconut oil and herbs.",
        details: [
            "Five 100 g bars",
            "Coconut-oil base",
            "Mixed scents: sandalwood, lemongrass, cinnamon and more",
            "Paper-wrapped, no plastic"
        ]
    }),
    p({
        slug: "yoga-mat",
        name: "Non-Slip Yoga Mat 6 mm",
        category: "beauty",
        origin: "imported",
        price: 3750,
        smart: 2800,
        stock: 30,
        tint: "#ebe4ea",
        ratio: 3 / 2,
        blurb: "Cushioned mat with a grippy surface, rolls up with a carry strap.",
        details: [
            "183 × 61 cm, 6 mm thick",
            "Textured non-slip surface",
            "Wipe clean",
            "Carry strap included"
        ]
    }),
    p({
        slug: "building-blocks",
        name: "Wooden Building Blocks, 60 Pieces",
        category: "kids",
        origin: "local",
        price: 3450,
        smart: 2550,
        stock: 22,
        tint: "#e3d6cb",
        ratio: 3 / 2,
        blurb: "Smooth, unpainted wooden blocks for towers, bridges and pretend play.",
        details: [
            "60 pieces in mixed shapes",
            "Sanded smooth, no paint",
            "Cotton storage bag",
            "For ages 2 and up"
        ]
    }),
    p({
        slug: "measuring-tape",
        name: "Tailor's Measuring Tape, 3 Pack",
        category: "tools",
        origin: "imported",
        price: 650,
        smart: 420,
        stock: 120,
        tint: "#f1f1f2",
        ratio: 1,
        blurb: "Soft 150 cm tapes for sewing, tailoring and body measurements.",
        details: [
            "150 cm / 60 inch",
            "Centimetres and inches",
            "Metal-tipped ends",
            "Three tapes per pack"
        ]
    }),
    p({
        slug: "cane-basket",
        name: "Woven Cane Storage Baskets, Pair",
        category: "home",
        origin: "local",
        price: 2850,
        smart: 2050,
        stock: 25,
        tint: "#e6d3c9",
        ratio: 3 / 2,
        blurb: "Two handwoven baskets for shelves, bathrooms and wardrobes.",
        details: [
            "Natural cane, woven by hand",
            "Two matching 28 cm baskets",
            "Sturdy rims with handles",
            "Wipe with a dry cloth"
        ]
    })
];
const bySlug = (slug)=>PRODUCTS.find((x)=>x.slug === slug);
const catLabel = (id)=>CATEGORIES.find((c)=>c.id === id)?.label ?? id;
const profit = (x, sell = x.price)=>sell - x.smart;
const margin = (x, sell = x.price)=>Math.round((sell - x.smart) / sell * 100);
const rs = (n)=>`Rs ${n.toLocaleString("en-LK")}`;
const thumb = (x)=>x.photo ?? `${x.img}-sm.webp`;
const photosOf = (x)=>x.gallery ?? (x.hd ? [
        x.hd
    ] : []);
const productNo = (x)=>x.own ? "OWN" : String(PRODUCTS.findIndex((q)=>q.slug === x.slug) + 1).padStart(3, "0");
const DELIVERY_FEE = 400;
const STATUS = {
    pending: {
        label: "Pending",
        note: "Order received, being packed"
    },
    courier: {
        label: "Courier",
        note: "Handed to the courier"
    },
    delivered: {
        label: "Delivered",
        note: "Delivered and paid (cash on delivery)"
    },
    returned: {
        label: "Returned",
        note: "Customer did not accept"
    }
};
const SELLER = {
    name: "Nadee",
    shop: "Nadee Online Mart",
    handle: "nadee-online-mart",
    joined: "2026-03-14",
    myProducts: [
        "earbuds",
        "smartwatch",
        "kettle",
        "linen-shirt",
        "perfume",
        "clay-pot",
        "speaker",
        "sunglasses"
    ]
};
const o = (id, date, status, name, city, items, tracking)=>({
        id,
        date,
        status,
        paid: status === "delivered",
        customer: {
            name,
            city,
            phone: "07X XXX XXXX"
        },
        items: items.map(([slug, qty])=>({
                slug,
                qty,
                price: bySlug(slug).price
            })),
        courier: tracking ? "Courier partner" : undefined,
        tracking
    });
const ORDERS = [
    o("ST-10482", "2026-12-03T09:12:00", "pending", "K. Perera", "Kegalle", [
        [
            "smartwatch",
            1
        ]
    ]),
    o("ST-10479", "2026-12-02T18:40:00", "pending", "S. Fernando", "Negombo", [
        [
            "kettle",
            1
        ],
        [
            "clay-pot",
            2
        ]
    ]),
    o("ST-10477", "2026-12-02T11:05:00", "pending", "R. Jayasinghe", "Kurunegala", [
        [
            "earbuds",
            1
        ]
    ]),
    o("ST-10471", "2026-12-01T16:22:00", "courier", "M. Silva", "Galle", [
        [
            "linen-shirt",
            2
        ]
    ], "TRK-58213"),
    o("ST-10468", "2026-11-30T13:48:00", "courier", "A. Rathnayake", "Kandy", [
        [
            "perfume",
            1
        ]
    ], "TRK-58190"),
    o("ST-10463", "2026-11-29T10:30:00", "courier", "D. Wijesekara", "Matara", [
        [
            "speaker",
            1
        ],
        [
            "sunglasses",
            1
        ]
    ], "TRK-58122"),
    o("ST-10455", "2026-11-27T19:02:00", "delivered", "H. Gunawardena", "Colombo 06", [
        [
            "smartwatch",
            1
        ]
    ], "TRK-57961"),
    o("ST-10448", "2026-11-26T08:15:00", "delivered", "P. Dissanayake", "Anuradhapura", [
        [
            "clay-pot",
            3
        ]
    ], "TRK-57902"),
    o("ST-10440", "2026-11-24T14:41:00", "delivered", "N. Bandara", "Ratnapura", [
        [
            "earbuds",
            1
        ],
        [
            "speaker",
            1
        ]
    ], "TRK-57844"),
    o("ST-10433", "2026-11-22T17:26:00", "delivered", "T. Senanayake", "Badulla", [
        [
            "kettle",
            1
        ]
    ], "TRK-57791"),
    o("ST-10421", "2026-11-19T12:09:00", "returned", "C. Herath", "Jaffna", [
        [
            "sunglasses",
            1
        ]
    ], "TRK-57655"),
    o("ST-10414", "2026-11-17T09:55:00", "delivered", "L. Abeysekara", "Gampaha", [
        [
            "linen-shirt",
            1
        ],
        [
            "perfume",
            1
        ]
    ], "TRK-57590")
];
const SAMPLE_TODAY = "2026-12-03";
const MON = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
];
const MONTH = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
];
const fmtDate = (iso)=>`${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]}`;
const fmtTime = (iso)=>iso.slice(11, 16);
const fmtMonth = (ym)=>`${MONTH[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const orderTotal = (x)=>x.items.reduce((s, i)=>s + i.price * i.qty, 0);
const orderProfit = (x)=>x.items.reduce((s, i)=>s + (i.price - bySlug(i.slug).smart) * i.qty, 0);
const PAYOUTS = [
    {
        month: "2026-11",
        amount: 12450,
        status: "scheduled",
        date: "2026-12-10"
    },
    {
        month: "2026-10",
        amount: 18900,
        status: "paid",
        ref: "PAY-2610-0418",
        date: "2026-11-10"
    },
    {
        month: "2026-09",
        amount: 15350,
        status: "paid",
        ref: "PAY-2609-0377",
        date: "2026-10-10"
    },
    {
        month: "2026-08",
        amount: 9800,
        status: "paid",
        ref: "PAY-2608-0312",
        date: "2026-09-10"
    },
    {
        month: "2026-07",
        amount: 6200,
        status: "paid",
        ref: "PAY-2607-0251",
        date: "2026-08-10"
    }
];
const WEEKLY_PROFIT = [
    {
        week: "13 Oct",
        v: 3100
    },
    {
        week: "20 Oct",
        v: 4250
    },
    {
        week: "27 Oct",
        v: 3800
    },
    {
        week: "3 Nov",
        v: 5100
    },
    {
        week: "10 Nov",
        v: 4600
    },
    {
        week: "17 Nov",
        v: 6300
    },
    {
        week: "24 Nov",
        v: 5750
    },
    {
        week: "1 Dec",
        v: 7200
    }
];
})];})()

//# sourceMappingURL=src_14cdax316eb8j._.js.map