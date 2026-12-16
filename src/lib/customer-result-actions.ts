// Labels shared by the customer study buttons and the bot's completed-system menu.
export const CUSTOMER_STUDIES = [
  { k: "pvsyst", t: "دراسة الأداء السنوي" },
  { k: "sld", t: "مخطط SLD" },
  { k: "feas", t: "دراسة الجدوى الاقتصادية" },
] as const;
export const CUSTOMER_RESTART_LABEL = "الرجوع للبداية";
export const customerResultActions = (hasSpec: boolean) => [
  { id: "quote", label: "عرض السعر" },
  ...(hasSpec ? CUSTOMER_STUDIES.map((s) => ({ id: s.k, label: s.t })) : []),
  { id: "buy", label: "متابعة الشراء" },
  { id: "reset", label: CUSTOMER_RESTART_LABEL },
];
